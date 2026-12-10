// All talking-to-the-backend code lives here, so components stay simple.
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3003';

// An anonymous id for this browser so the server can stop double-voting.
// It is random and never linked to who you are.
function voterId() {
  let id = localStorage.getItem('readit-voter');
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem('readit-voter', id);
  }
  return id;
}

async function request(path, options = {}) {
  const res = await fetch(API_URL + path, {
    ...options,
    headers: { 'Content-Type': 'application/json', 'x-voter-id': voterId(), ...options.headers },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const getPosts = (sort, community) => request(`/posts?sort=${sort}&community=${community}`);
export const getPost = (id) => request(`/posts/${id}`);
export const createPost = (post) => request('/posts', { method: 'POST', body: JSON.stringify(post) });
export const vote = (id, value) => request(`/posts/${id}/vote`, { method: 'POST', body: JSON.stringify({ value }) });
export const addComment = (id, comment) => request(`/posts/${id}/comments`, { method: 'POST', body: JSON.stringify(comment) });
