import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import connectDB from './db.js';
import Post from './postModel.js';

const app = express();
const PORT = process.env.PORT || 3003;

app.use(cors());
app.use(express.json());

const handle = (fn) => (req, res) =>
  fn(req, res).catch((err) => {
    if (err.name === 'ValidationError') return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  });

const checkId = (req, res, next) =>
  mongoose.isValidObjectId(req.params.id) ? next() : res.status(400).json({ error: 'Invalid post id' });

// Turns a post document into what the browser sees: no voter list, just "how did *I* vote?"
async function withMyVote(posts, voterId) {
  const ids = posts.map((p) => p._id);
  const voted = await Post.find({ _id: { $in: ids } }).select('votes');
  const mine = new Map(voted.map((p) => [String(p._id), p.votes.find((v) => v.voterId === voterId)?.value || 0]));
  return posts.map((p) => ({ ...p.toObject(), commentCount: p.comments.length, myVote: mine.get(String(p._id)) || 0 }));
}

// "Hot" ranking: a good score helps, being old hurts (simplified Reddit formula)
const hotness = (p) => {
  const order = Math.log10(Math.max(Math.abs(p.score), 1));
  const sign = Math.sign(p.score);
  const hoursOld = (Date.now() - p.createdAt) / 3.6e6;
  return sign * order - hoursOld / 12;
};

app.get('/', (req, res) => res.json({ message: 'ReadIt API 🗣️', endpoints: ['GET /posts', 'POST /posts', 'GET /posts/:id', 'POST /posts/:id/vote', 'POST /posts/:id/comments'] }));

// READ — feed with sort (hot | new | top) and optional community filter
app.get('/posts', handle(async (req, res) => {
  const { sort = 'hot', community } = req.query;
  const filter = community && community !== 'all' ? { community } : {};
  let posts = await Post.find(filter).sort(sort === 'top' ? { score: -1, createdAt: -1 } : { createdAt: -1 }).limit(200);
  if (sort === 'hot') posts = posts.sort((a, b) => hotness(b) - hotness(a));
  res.json(await withMyVote(posts, req.get('x-voter-id')));
}));

// READ — one post with all comments
app.get('/posts/:id', checkId, handle(async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found' });
  const [full] = await withMyVote([post], req.get('x-voter-id'));
  res.json(full);
}));

// CREATE
app.post('/posts', handle(async (req, res) => {
  const { content, anonymousName, community } = req.body;
  const post = await Post.create({ content, anonymousName: anonymousName?.trim() || undefined, community });
  res.status(201).json({ ...post.toObject(), commentCount: 0, myVote: 0 });
}));

// VOTE — value 1 (up) or -1 (down). Voting the same way twice removes your vote.
app.post('/posts/:id/vote', checkId, handle(async (req, res) => {
  const voterId = req.get('x-voter-id');
  const value = Number(req.body.value);
  if (!voterId) return res.status(400).json({ error: 'Missing x-voter-id header' });
  if (![1, -1].includes(value)) return res.status(400).json({ error: 'value must be 1 or -1' });

  const post = await Post.findById(req.params.id).select('+votes');
  if (!post) return res.status(404).json({ error: 'Post not found' });

  const existing = post.votes.find((v) => v.voterId === voterId);
  if (!existing) post.votes.push({ voterId, value });
  else if (existing.value === value) post.votes = post.votes.filter((v) => v.voterId !== voterId);
  else existing.value = value;

  post.score = post.votes.reduce((sum, v) => sum + v.value, 0);
  await post.save();
  res.json({ score: post.score, myVote: post.votes.find((v) => v.voterId === voterId)?.value || 0 });
}));

// COMMENT
app.post('/posts/:id/comments', checkId, handle(async (req, res) => {
  const { text, anonymousName } = req.body;
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found' });
  post.comments.push({ text, anonymousName: anonymousName?.trim() || undefined });
  await post.save();
  res.status(201).json(post.comments.at(-1));
}));

await connectDB('readit');

// Fixed _ids + upsert means two servers starting at once can't both add the starter posts
const STARTER_POSTS = [
  { _id: '000000000000000000000001', content: 'First post on ReadIt! Everything here is anonymous — say hi 👋', anonymousName: 'TFW Bot', community: 'general', score: 3, votes: [{ voterId: 'seed-1', value: 1 }, { voterId: 'seed-2', value: 1 }, { voterId: 'seed-3', value: 1 }] },
  { _id: '000000000000000000000002', content: 'Hot take: MongoDB is easier than SQL for your first full-stack app.', anonymousName: 'mern_enjoyer', community: 'tech', score: 1, votes: [{ voterId: 'seed-1', value: 1 }], comments: [{ text: 'Until you need joins 😅', anonymousName: 'sql_fan' }] },
];
if ((await Post.estimatedDocumentCount()) === 0) {
  await Post.bulkWrite(STARTER_POSTS.map(({ _id, ...doc }) => ({ updateOne: { filter: { _id }, update: { $setOnInsert: doc }, upsert: true } })));
}

app.listen(PORT, () => console.log(`ReadIt API on http://localhost:${PORT}`));

// Vercel runs the app from this export; app.listen above is for running it on your own computer
export default app;
