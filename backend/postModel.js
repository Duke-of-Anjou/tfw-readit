import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    anonymousName: { type: String, trim: true, maxlength: 40, default: 'Anonymous' },
  },
  { timestamps: true }
);

// Every post remembers who voted (by an anonymous browser id, never a real identity)
// so nobody can upvote the same post 50 times.
const voteSchema = new mongoose.Schema(
  { voterId: { type: String, required: true }, value: { type: Number, enum: [-1, 1], required: true } },
  { _id: false }
);

const postSchema = new mongoose.Schema(
  {
    content: { type: String, required: true, trim: true, maxlength: 2000 },
    anonymousName: { type: String, trim: true, maxlength: 40, default: 'Anonymous' },
    community: { type: String, enum: ['general', 'school', 'tech', 'memes', 'confessions', 'ideas'], default: 'general' },
    score: { type: Number, default: 0 },
    votes: { type: [voteSchema], default: [], select: false },
    comments: { type: [commentSchema], default: [] },
  },
  { timestamps: true }
);

const Post = mongoose.model('Post', postSchema);

export default Post;
