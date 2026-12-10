import { useCallback, useEffect, useState } from 'react';
import { getPosts, getPost, createPost, vote, addComment } from './api.js';

const COMMUNITIES = ['general', 'school', 'tech', 'memes', 'confessions', 'ideas'];
const SORTS = { hot: '🔥 Hot', new: '✨ New', top: '🏆 Top' };

function timeAgo(date) {
  const s = (Date.now() - new Date(date)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

// Same name → same colour avatar, so regular posters are recognisable without accounts
function Avatar({ name }) {
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return <span className="avatar" style={{ background: `hsl(${hue} 70% 55%)` }}>{name[0]?.toUpperCase()}</span>;
}

function VoteBox({ post, onVoted }) {
  const [busy, setBusy] = useState(false);
  const cast = async (value) => {
    setBusy(true);
    try {
      const result = await vote(post._id, value);
      onVoted({ ...post, ...result });
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="votes">
      <button disabled={busy} className={post.myVote === 1 ? 'up on' : 'up'} onClick={() => cast(1)} aria-label="Upvote">▲</button>
      <span className={post.myVote === 1 ? 'up' : post.myVote === -1 ? 'down' : ''}>{post.score}</span>
      <button disabled={busy} className={post.myVote === -1 ? 'down on' : 'down'} onClick={() => cast(-1)} aria-label="Downvote">▼</button>
    </div>
  );
}

function Composer({ onCreated }) {
  const [content, setContent] = useState('');
  const [name, setName] = useState(() => localStorage.getItem('readit-name') || '');
  const [community, setCommunity] = useState('general');
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!content.trim()) return;
    try {
      localStorage.setItem('readit-name', name);
      const post = await createPost({ content, anonymousName: name, community });
      setContent('');
      setError('');
      onCreated(post);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <form className="card composer" onSubmit={submit}>
      <textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="What's on your mind? Nobody will know it's you 🤫" maxLength={2000} />
      <div className="row">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nickname (optional)" maxLength={40} />
        <select value={community} onChange={(e) => setCommunity(e.target.value)}>
          {COMMUNITIES.map((c) => <option key={c} value={c}>r/{c}</option>)}
        </select>
        <span className="count">{content.length}/2000</span>
        <button disabled={!content.trim()}>Post</button>
      </div>
      {error && <p className="error">{error}</p>}
    </form>
  );
}

function PostCard({ post, onChange, onOpen }) {
  return (
    <article className="card post">
      <VoteBox post={post} onVoted={onChange} />
      <div className="body">
        <div className="meta">
          <Avatar name={post.anonymousName} />
          <b>{post.anonymousName}</b> in <span className="tag">r/{post.community}</span> · {timeAgo(post.createdAt)}
        </div>
        <p>{post.content}</p>
        <button className="link" onClick={() => onOpen(post._id)}>💬 {post.commentCount} comment{post.commentCount === 1 ? '' : 's'}</button>
      </div>
    </article>
  );
}

function PostPage({ id, onBack, onChange }) {
  const [post, setPost] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    getPost(id).then(setPost).catch((e) => setError(e.message));
  }, [id]);

  const update = (p) => { setPost(p); onChange(p); };

  const comment = async (e) => {
    e.preventDefault();
    try {
      const c = await addComment(id, { text, anonymousName: localStorage.getItem('readit-name') || '' });
      update({ ...post, comments: [...post.comments, c], commentCount: post.commentCount + 1 });
      setText('');
    } catch (err) {
      setError(err.message);
    }
  };

  if (error) return <p className="error">{error}</p>;
  if (!post) return <p className="muted">Loading…</p>;

  return (
    <>
      <button className="link back" onClick={onBack}>← back to feed</button>
      <PostCard post={post} onChange={update} onOpen={() => {}} />
      <form className="card composer" onSubmit={comment}>
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a comment…" maxLength={1000} />
        <div className="row"><span className="count" /><button disabled={!text.trim()}>Comment</button></div>
      </form>
      {post.comments.map((c) => (
        <div className="card comment" key={c._id}>
          <div className="meta"><Avatar name={c.anonymousName} /><b>{c.anonymousName}</b> · {timeAgo(c.createdAt)}</div>
          <p>{c.text}</p>
        </div>
      ))}
    </>
  );
}

export default function App() {
  const [posts, setPosts] = useState([]);
  const [sort, setSort] = useState('hot');
  const [community, setCommunity] = useState('all');
  const [openId, setOpenId] = useState(null);
  const [status, setStatus] = useState('loading');

  const load = useCallback(async () => {
    try {
      setPosts(await getPosts(sort, community));
      setStatus('ok');
    } catch {
      setStatus('offline');
    }
  }, [sort, community]);

  useEffect(() => { load(); }, [load]);

  const replacePost = (p) => setPosts((list) => list.map((x) => (x._id === p._id ? { ...x, ...p } : x)));

  return (
    <div className="layout">
      <header>
        <h1 onClick={() => setOpenId(null)}>🗣️ ReadIt</h1>
        <span className="muted">say it anonymously</span>
      </header>

      <aside>
        <h3>Communities</h3>
        {['all', ...COMMUNITIES].map((c) => (
          <button key={c} className={c === community ? 'nav on' : 'nav'} onClick={() => { setCommunity(c); setOpenId(null); }}>
            {c === 'all' ? '🌐 all' : `r/${c}`}
          </button>
        ))}
      </aside>

      <main>
        {openId ? (
          <PostPage id={openId} onBack={() => { setOpenId(null); load(); }} onChange={replacePost} />
        ) : (
          <>
            <Composer onCreated={(p) => (community === 'all' || p.community === community) && setPosts((list) => [p, ...list])} />
            <div className="sorts">
              {Object.entries(SORTS).map(([key, label]) => (
                <button key={key} className={sort === key ? 'on' : ''} onClick={() => setSort(key)}>{label}</button>
              ))}
            </div>
            {status === 'loading' && <p className="muted">Loading…</p>}
            {status === 'offline' && <p className="error">Can't reach the ReadIt backend. Start it with <code>npm start</code> in the backend folder.</p>}
            {status === 'ok' && posts.length === 0 && <p className="muted">No posts here yet. Be the first!</p>}
            {posts.map((p) => <PostCard key={p._id} post={p} onChange={replacePost} onOpen={setOpenId} />)}
          </>
        )}
      </main>
    </div>
  );
}
