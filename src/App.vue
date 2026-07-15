<script setup>
import {computed, ref, watch} from 'vue';
import {categories} from './data/seed';
import {loadNick,saveNick,loadPosts,savePosts,loadLiked,saveLiked,resetAll} from './services/storage';

const nickname=ref(loadNick()); const draftNick=ref(''); const entering=ref(false);
const posts=ref(loadPosts()); const liked=ref(loadLiked()); const active=ref('all'); const search=ref(''); const sort=ref('latest');
const showWrite=ref(false); const showGames=ref(false); const showDetail=ref(null); const aiBusy=ref(false);
const form=ref({category:'letter',title:'',body:'',pollA:'',pollB:''});
const names=['대나무검객','낭만적인_커피중독자','코딩하는_파이썬','밤샘죽순','초록판다','익명개발자'];
watch(posts,v=>savePosts(v),{deep:true}); watch(liked,v=>saveLiked(v),{deep:true});
const catMap=Object.fromEntries(categories.map(c=>[c.id,c]));
const filtered=computed(()=>posts.value.filter(p=>(active.value==='all'||p.category===active.value)&&(`${p.title} ${p.body} ${p.author}`.toLowerCase().includes(search.value.toLowerCase()))).sort((a,b)=>sort.value==='popular'?b.likes-a.likes:b.createdAt-a.createdAt));
const hot=computed(()=>[...posts.value].sort((a,b)=>b.likes-a.likes).slice(0,5));
const categoryCounts=computed(()=>Object.fromEntries(categories.map(c=>[c.id,c.id==='all'?posts.value.length:posts.value.filter(p=>p.category===c.id).length])));
function randomNick(){draftNick.value=names[Math.floor(Math.random()*names.length)]}
function enter(){const n=draftNick.value.trim();if(n.length<2)return alert('닉네임을 2자 이상 입력해주세요.');entering.value=true;setTimeout(()=>{nickname.value=n;saveNick(n);},900)}
function submitPost(){if(!form.value.title.trim()||!form.value.body.trim())return alert('제목과 내용을 입력해주세요.');const p={id:crypto.randomUUID(),category:form.value.category,title:form.value.title,body:form.value.body,author:nickname.value,createdAt:Date.now(),likes:0,comments:[],image:catMap[form.value.category].icon};if(form.value.category==='balance')p.poll={a:form.value.pollA||'선택 A',b:form.value.pollB||'선택 B',aVotes:0,bVotes:0,voters:[]};posts.value.unshift(p);form.value={category:active.value==='all'?'letter':active.value,title:'',body:'',pollA:'',pollB:''};showWrite.value=false}
function toggleLike(p){const i=liked.value.indexOf(p.id); if(i>=0){liked.value.splice(i,1);p.likes--}else{liked.value.push(p.id);p.likes++}}
function addComment(p,text){if(!text.trim())return;p.comments.push({id:crypto.randomUUID(),author:nickname.value,body:text.trim(),createdAt:Date.now()})}
function vote(p,k){if(p.poll.voters.includes(nickname.value))return alert('이미 투표했습니다.');p.poll[k+'Votes']++;p.poll.voters.push(nickname.value)}
function time(t){const m=Math.floor((Date.now()-t)/60000);return m<1?'방금 전':m<60?`${m}분 전`:m<1440?`${Math.floor(m/60)}시간 전`:`${Math.floor(m/1440)}일 전`}
async function ai(mode,prompt){aiBusy.value=true;try{const r=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode,prompt})});const d=await r.json();if(!r.ok)throw new Error(d.error);return d.text}catch(e){alert(e.message);return ''}finally{aiBusy.value=false}}
async function aiDebate(p){const text=await ai('debate',p.title+'\n'+p.body);if(text)addComment(p,'🤖 AI 논객: '+text)}
async function aiRewrite(){const text=await ai('rewrite',form.value.body);if(text)form.value.body=text}
function logout(){localStorage.removeItem('ssa-round:nickname');nickname.value='';draftNick.value=''}

import { analyzeText, rewriteText } from './services/moderation';

const aiNotice = ref(null);
const aiChatOpen = ref(false);
const aiChatMessages = ref([]);
const aiChatInput = ref('');

function setNotice(title, message, type = 'info') {
  aiNotice.value = { title, message, type };
}

async function moderateContent(text, { category, contentType }) {
  const raw = String(text || '').trim();
  if (!raw) {
    return { text: '', score: 0, level: 'safe', reason: '내용이 비어 있습니다.', rewritten: false };
  }

  const result = analyzeText(raw, { category, contentType });
  return {
    text: result.level === 'danger' ? result.sanitizedText : raw,
    score: result.score,
    level: result.level,
    reason: result.reason,
    rewritten: result.level === 'danger'
  };
}

</script>

<template>
  <div v-if="!nickname" class="login" :class="{ entering }">
    <div class="login-card" @animationend="() => {}">
      <h2><span>🌿</span> 죽림고수의 길로 입문하라! <span>🌿</span></h2>
      <p>사용할 익명 닉네임을 입력해주세요.</p>

      <div class="nick-input">
        <input
          v-model="draftNick"
          maxlength="10"
          autofocus
          placeholder="닉네임을 입력하세요 (2~10자)"
          @keyup.enter="enter"
        >
        <button type="button" title="익명 닉네임 자동 완성" @click="randomNick">🎲</button>
      </div>

      <small>✨ Enter 키를 누르면 익명 커뮤니티로 입장합니다.</small>
    </div>
  </div>

  <div v-else class="app-shell">
    <header class="topbar"><div class="brand" @click="active='all'">🎋 <b>SSA ROUND</b><span>익명숲</span></div><div class="search"><span>⌕</span><input v-model="search" placeholder="글 제목, 내용, 태그 검색..."></div><div class="top-actions"><button class="dark" @click="showGames=true">💣 지뢰찾기</button><button class="green" @click="showGames=true">⚪ AI 오목</button><button>🔔</button><button @click="logout">🐼 {{nickname}}</button></div></header>
    <div class="layout">
      <aside class="left"><section class="panel categories"><h3>카테고리</h3><button v-for="c in categories" :key="c.id" :class="{active:active===c.id}" @click="active=c.id"><span>{{c.icon}} {{c.name}}</span><em>{{categoryCounts[c.id]}}</em></button></section><section class="forest-card"><h3>죽림고수 배경</h3><small>숲의 비밀</small><b>익명으로 자유롭게,<br>함께 성장하는 공간</b><p>모든 대나무숲 이야기는 익명으로 보호됩니다.</p></section></aside>
      <main class="content"><section class="hero"><small>ACTIVE BOARD</small><h1>{{active==='all'?'실시간 대나무숲 전체피드':catMap[active].name}}</h1><p>{{active==='all'?'지금 이 순간, 익명의 이야기들이 피어나는 공간':'카테고리에 맞는 이야기와 참여형 기능을 즐겨보세요.'}}</p></section><div class="toolbar"><select v-model="sort"><option value="latest">최신순</option><option value="popular">인기순</option></select><button class="write" @click="showWrite=true">✎ 글쓰기</button></div>
        <article v-for="p in filtered" :key="p.id" class="post" :class="'post-'+p.category" @click="showDetail=p"><div class="post-main"><div class="meta"><b :style="{color:catMap[p.category].color}">{{catMap[p.category].icon}} {{catMap[p.category].name}}</b><span>👤 {{p.author}}</span><span>{{time(p.createdAt)}}</span></div><h2>{{p.title}} 🌿</h2><p>{{p.body}}</p><div v-if="p.poll" class="poll" @click.stop><button @click="vote(p,'a')"><small>선택 A</small><b>{{p.poll.a}}</b><span>{{p.poll.aVotes}}표</span></button><button @click="vote(p,'b')"><small>선택 B</small><b>{{p.poll.b}}</b><span>{{p.poll.bVotes}}표</span></button><div class="bar"><i :style="{width:(p.poll.aVotes/(p.poll.aVotes+p.poll.bVotes||1)*100)+'%'}"></i></div></div><div class="stats"><button @click.stop="toggleLike(p)">{{liked.includes(p.id)?'♥':'♡'}} {{p.likes}}</button><span>💬 {{p.comments.length}}</span><button v-if="p.category==='debate'" @click.stop="aiDebate(p)">🤖 AI 반론</button></div></div><div class="post-art">{{p.image}}</div></article>
      </main>
      <aside class="right"><section class="panel hot"><h3>🔥 실시간 HOT 게시판</h3><div v-for="(p,i) in hot" :key="p.id" @click="showDetail=p"><b>#{{i+1}}</b><span>{{p.title}}</span><em>♥{{p.likes}}</em></div></section><section class="panel profile"><h3>내 정보</h3><div>🐼 <b>{{nickname}}</b></div><button @click="logout">닉네임 변경</button><blockquote>“대나무는 속이 비어있어도,<br>강하게 자란다.”</blockquote></section><section class="panel safe"><h3>🛡 SSA ROUND 익명 안전성</h3><p>게시글과 댓글은 브라우저 localStorage에만 저장됩니다.</p><b>{{posts.length}} 전체글 · {{posts.reduce((a,p)=>a+p.comments.length,0)}} 댓글</b><button @click="resetAll">로컬 데이터 초기화</button></section></aside>
    </div>

    <div v-if="showWrite" class="modal" @click.self="showWrite=false"><section class="modal-card"><button class="close" @click="showWrite=false">×</button><h2>🌿 익명으로 새 글 등록</h2><select v-model="form.category"><option v-for="c in categories.slice(1)" :value="c.id">{{c.name}}</option></select><input v-model="form.title" placeholder="글 제목을 입력하세요"><textarea v-model="form.body" placeholder="대나무숲에 하고 싶은 이야기를 속삭이세요..."></textarea><template v-if="form.category==='balance'"><input v-model="form.pollA" placeholder="선택 A"><input v-model="form.pollB" placeholder="선택 B"></template><div class="modal-actions"><button @click="aiRewrite" :disabled="aiBusy">✨ AI 문장 다듬기</button><button class="green" @click="submitPost">➤ 대나무에 매달기</button></div></section></div>
    <div v-if="showDetail" class="modal" @click.self="showDetail=null"><section class="modal-card detail"><button class="close" @click="showDetail=null">×</button><small>{{catMap[showDetail.category].name}} · {{showDetail.author}}</small><h2>{{showDetail.title}}</h2><p class="body">{{showDetail.body}}</p><div class="comments"><h3>댓글 {{showDetail.comments.length}}</h3><div v-for="c in showDetail.comments"><b>{{c.author}}</b><p>{{c.body}}</p></div><form @submit.prevent="e=>{addComment(showDetail,e.target.elements.comment.value);e.target.reset()}"><input name="comment" placeholder="익명 댓글을 입력하세요"><button>등록</button></form></div></section></div>
    <div v-if="showGames" class="modal" @click.self="showGames=false"><section class="modal-card games"><button class="close" @click="showGames=false">×</button><h2>🎮 미니게임</h2><p>지뢰찾기와 AI 오목은 프로젝트 확장용 진입점입니다.</p><div class="game-grid"><button @click="alert('지뢰찾기: 9×9 보드 구현 영역')">💣<b>지뢰찾기</b><span>9×9 초급 보드</span></button><button @click="alert('AI 오목: 휴리스틱 AI 구현 영역')">⚪<b>AI 오목</b><span>컴퓨터와 15×15 대결</span></button></div></section></div>
  </div>
</template>
