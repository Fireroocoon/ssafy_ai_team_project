import { seedPosts } from '../data/seed';

const K = {
  user: 'ssa-round:user',
  posts: 'ssa-round:posts',
  liked: 'ssa-round:liked',
};

function cloneSeedPosts() {
  return structuredClone(seedPosts);
}

export function loadUser() {
  try {
    const value = JSON.parse(localStorage.getItem(K.user));
    return value?.id && value?.nickname ? value : null;
  } catch {
    return null;
  }
}

export function saveUser(nickname) {
  const oldUser = loadUser();

  const user = {
    id: oldUser?.id || crypto.randomUUID(),
    nickname,
    createdAt: oldUser?.createdAt || Date.now(),
  };

  localStorage.setItem(K.user, JSON.stringify(user));
  return user;
}

export function removeUser() {
  localStorage.removeItem(K.user);
}

export function loadPosts() {
  try {
    const value = JSON.parse(localStorage.getItem(K.posts));
    return Array.isArray(value) ? value : cloneSeedPosts();
  } catch {
    return cloneSeedPosts();
  }
}

export function savePosts(posts) {
  localStorage.setItem(K.posts, JSON.stringify(posts));
}

export function loadLiked() {
  try {
    const value = JSON.parse(localStorage.getItem(K.liked));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function saveLiked(value) {
  localStorage.setItem(K.liked, JSON.stringify(value));
}

export function resetAll() {
  Object.values(K).forEach((key) => localStorage.removeItem(key));
  location.reload();
}