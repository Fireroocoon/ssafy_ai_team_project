import { seedPosts } from '../data/seed';
const K={nick:'ssa-round:nickname',posts:'ssa-round:posts',liked:'ssa-round:liked'};
export const loadNick=()=>localStorage.getItem(K.nick)||'';
export const saveNick=n=>localStorage.setItem(K.nick,n);
export const loadPosts=()=>{try{const v=JSON.parse(localStorage.getItem(K.posts));return Array.isArray(v)?v:structuredClone(seedPosts)}catch{return structuredClone(seedPosts)}};
export const savePosts=p=>localStorage.setItem(K.posts,JSON.stringify(p));
export const loadLiked=()=>{try{return JSON.parse(localStorage.getItem(K.liked))||[]}catch{return[]}};
export const saveLiked=v=>localStorage.setItem(K.liked,JSON.stringify(v));
export const resetAll=()=>{Object.values(K).forEach(k=>localStorage.removeItem(k));location.reload()};
