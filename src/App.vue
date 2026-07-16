<script setup>
import {
  computed,
  nextTick,
  ref,
  watch,
} from 'vue';
import { categories } from './data/seed';
import {
  loadUser,
  saveUser,
  removeUser,
  loadPosts,
  savePosts,
  loadLiked,
  saveLiked,
  resetAll,
} from './services/storage';

const currentUser = ref(loadUser());

const nickname = computed(() => currentUser.value?.nickname ?? '');

const draftNick = ref('');
const entering = ref(false);

const posts = ref(loadPosts());
const liked = ref(loadLiked());

const active = ref('all');
const search = ref('');
const sort = ref('latest');

const showWrite = ref(false);
const showGames = ref(false);
const showDetail = ref(null);
const aiBusy = ref(false);

const aiReplyingPostIds = ref([]);
const dailyPostBusy = ref(false);

const AI_AUTHOR = {
  id: 'ssa-round-ai-debater',
  nickname: '🤖 AI 논객',
};

const DAILY_POST_KEY = 'ssa-round:daily-ai-post-date';

const editingPostId = ref(null);
const editPostForm = ref({
  title: '',
  body: '',
});

const editingCommentId = ref(null);
const editCommentBody = ref('');

const form = ref({
  category: 'letter',
  title: '',
  body: '',
  pollA: '',
  pollB: '',
});

const names = [
  '대나무검객',
  '낭만적인_커피중독자',
  '코딩하는_파이썬',
  '밤샘죽순',
  '초록판다',
  '익명개발자',
];

watch(
  posts,
  (value) => {
    savePosts(value);
  },
  { deep: true },
);

watch(
  liked,
  (value) => {
    saveLiked(value);
  },
  { deep: true },
);

const catMap = Object.fromEntries(
  categories.map((category) => [category.id, category]),
);

const filtered = computed(() => {
  const keyword = search.value.trim().toLowerCase();

  return posts.value
    .filter((post) => {
      const matchesCategory =
        active.value === 'all' || post.category === active.value;

      const searchableText =
        `${post.title ?? ''} ${post.body ?? ''} ${post.author ?? ''}`.toLowerCase();

      return matchesCategory && searchableText.includes(keyword);
    })
    .sort((a, b) => {
      if (sort.value === 'popular') {
        return (b.likes ?? 0) - (a.likes ?? 0);
      }

      return b.createdAt - a.createdAt;
    });
});

const hot = computed(() =>
  [...posts.value]
    .sort((a, b) => (b.likes ?? 0) - (a.likes ?? 0))
    .slice(0, 5),
);

const categoryCounts = computed(() =>
  Object.fromEntries(
    categories.map((category) => [
      category.id,
      category.id === 'all'
        ? posts.value.length
        : posts.value.filter((post) => post.category === category.id).length,
    ]),
  ),
);

function getLocalDateKey() {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const date = String(now.getDate()).padStart(2, '0');

  return `${year}-${month}-${date}`;
}

function isAIReplying(postId) {
  return aiReplyingPostIds.value.includes(postId);
}

function beginAIReply(postId) {
  if (!aiReplyingPostIds.value.includes(postId)) {
    aiReplyingPostIds.value.push(postId);
  }
}

function finishAIReply(postId) {
  aiReplyingPostIds.value =
    aiReplyingPostIds.value.filter(
      (id) => id !== postId,
    );
}

function randomNick() {
  draftNick.value = names[Math.floor(Math.random() * names.length)];
}

function enter() {
  const value = draftNick.value.trim();

  if (value.length < 2) {
    alert('닉네임을 2자 이상 입력해주세요.');
    return;
  }

  if (entering.value) return;

  entering.value = true;

  setTimeout(() => {
    currentUser.value = saveUser(value);
    entering.value = false;
  }, 900);
}

function logout() {
  removeUser();

  currentUser.value = null;
  draftNick.value = '';
  entering.value = false;

  showWrite.value = false;
  showDetail.value = null;

  cancelEditPost();
  cancelEditComment();
}

async function createAIReply({
  post,
  userMessage,
  triggerType,
}) {
  if (!post || post.category !== 'debate') return;
  if (!userMessage?.trim()) return;
  if (isAIReplying(post.id)) return;

  beginAIReply(post.id);

  try {
    /*
     * 방금 작성된 사용자 댓글이 화면에 먼저 렌더링된 후
     * AI 요청을 보내도록 한 틱 기다린다.
     */
    await nextTick();

    const response = await fetch('/api/ai/reply', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        triggerType,

        postTitle: post.title,
        postBody: post.body,

        comments: (post.comments ?? []).map(
          (comment) => ({
            author: comment.author,
            body: comment.body,
            isAI: Boolean(comment.isAI),
          }),
        ),

        userMessage,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || 'AI 댓글 생성에 실패했습니다.',
      );
    }

    if (!Array.isArray(post.comments)) {
      post.comments = [];
    }

    post.comments.push({
      id: crypto.randomUUID(),

      authorId: AI_AUTHOR.id,
      author: AI_AUTHOR.nickname,
      isAI: true,

      body: data.text.trim(),

      createdAt: Date.now(),
      updatedAt: null,
    });
  } catch (error) {
    console.error('AI 대응 댓글 생성 실패:', error);
  } finally {
    finishAIReply(post.id);
  }
}

async function createDailyAIPost() {
  if (dailyPostBusy.value) return;

  const today = getLocalDateKey();
  const savedDate = localStorage.getItem(DAILY_POST_KEY);

  const alreadyExists = posts.value.some(
    (post) =>
      post.category === 'debate' &&
      post.authorId === AI_AUTHOR.id &&
      post.dailyDate === today,
  );

  if (savedDate === today || alreadyExists) {
    return;
  }

  dailyPostBusy.value = true;

  try {
    const response = await fetch('/api/ai/daily-post', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        date: today,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error ||
          '오늘의 AI 토론 생성에 실패했습니다.',
      );
    }

    const dailyPost = {
      id: crypto.randomUUID(),
      category: 'debate',

      title: data.title,
      body: data.body,

      authorId: AI_AUTHOR.id,
      author: AI_AUTHOR.nickname,
      isAI: true,
      dailyDate: today,

      createdAt: Date.now(),
      updatedAt: null,

      likes: 0,
      comments: [],
      image: catMap.debate?.icon ?? '🤖',
    };

    posts.value.unshift(dailyPost);

    localStorage.setItem(DAILY_POST_KEY, today);
  } catch (error) {
    console.error('오늘의 AI 게시글 생성 실패:', error);

    /*
     * 서버가 꺼져 있거나 API 오류가 발생해도
     * 사이트 전체가 멈추지 않도록 알림은 표시하지 않는다.
     */
  } finally {
    dailyPostBusy.value = false;
  }
}

async function submitPost() {
  const title = form.value.title.trim();
  const body = form.value.body.trim();

  if (!title || !body) {
    alert('제목과 내용을 입력해주세요.');
    return;
  }

  if (!currentUser.value) {
    alert('로그인이 필요합니다.');
    return;
  }

  const category = catMap[form.value.category]
    ? form.value.category
    : 'letter';

  const post = {
    id: crypto.randomUUID(),
    category,

    title,
    body,

    authorId: currentUser.value.id,
    author: currentUser.value.nickname,
    isAI: false,

    createdAt: Date.now(),
    updatedAt: null,

    likes: 0,
    comments: [],
    image: catMap[category]?.icon ?? '🌿',
  };

  if (category === 'balance') {
    post.poll = {
      a: form.value.pollA.trim() || '선택 A',
      b: form.value.pollB.trim() || '선택 B',
      aVotes: 0,
      bVotes: 0,
      voters: [],
    };
  }

  posts.value.unshift(post);

  form.value = {
    category: active.value === 'all' ? 'letter' : active.value,
    title: '',
    body: '',
    pollA: '',
    pollB: '',
  };

  showWrite.value = false;

  if (post.category === 'debate') {
    await createAIReply({
      post,
      userMessage: `${post.title}\n${post.body}`,
      triggerType: 'post',
    });
  }
}

function isMyPost(post) {
  return Boolean(
    currentUser.value &&
      !post?.isAI &&
      post?.authorId &&
      post.authorId === currentUser.value.id,
  );
}

function startEditPost(post) {
  if (!isMyPost(post)) {
    alert('본인이 작성한 게시글만 수정할 수 있습니다.');
    return;
  }

  editingPostId.value = post.id;
  editPostForm.value = {
    title: post.title,
    body: post.body,
  };
}

function saveEditedPost(post) {
  if (!isMyPost(post)) {
    alert('게시글 수정 권한이 없습니다.');
    return;
  }

  const title = editPostForm.value.title.trim();
  const body = editPostForm.value.body.trim();

  if (!title || !body) {
    alert('제목과 내용을 입력해주세요.');
    return;
  }

  post.title = title;
  post.body = body;
  post.updatedAt = Date.now();

  cancelEditPost();
}

function cancelEditPost() {
  editingPostId.value = null;
  editPostForm.value = {
    title: '',
    body: '',
  };
}

function deletePost(post) {
  if (!isMyPost(post)) {
    alert('본인이 작성한 게시글만 삭제할 수 있습니다.');
    return;
  }

  const confirmed = confirm(
    '게시글을 삭제하시겠습니까?\n게시글의 댓글도 함께 삭제됩니다.',
  );

  if (!confirmed) return;

  posts.value = posts.value.filter((item) => item.id !== post.id);

  if (showDetail.value?.id === post.id) {
    showDetail.value = null;
  }

  cancelEditPost();
  cancelEditComment();
}

function toggleLike(post) {
  const index = liked.value.indexOf(post.id);

  if (index >= 0) {
    liked.value.splice(index, 1);
    post.likes = Math.max(0, (post.likes ?? 0) - 1);
    return;
  }

  liked.value.push(post.id);
  post.likes = (post.likes ?? 0) + 1;
}

async function addComment(post, text) {
  const body = text.trim();

  if (!body) {
    return false;
  }

  if (!currentUser.value) {
    alert('로그인이 필요합니다.');
    return false;
  }

  if (!Array.isArray(post.comments)) {
    post.comments = [];
  }

  const comment = {
    id: crypto.randomUUID(),

    authorId: currentUser.value.id,
    author: currentUser.value.nickname,
    isAI: false,

    body,

    createdAt: Date.now(),
    updatedAt: null,
  };

  post.comments.push(comment);

  if (post.category === 'debate') {
    await createAIReply({
      post,
      userMessage: body,
      triggerType: 'comment',
    });
  }

  return true;
}

function isMyComment(comment) {
  return Boolean(
    currentUser.value &&
      !comment?.isAI &&
      comment?.authorId &&
      comment.authorId === currentUser.value.id,
  );
}

function startEditComment(comment) {
  if (!isMyComment(comment)) {
    alert('본인이 작성한 댓글만 수정할 수 있습니다.');
    return;
  }

  editingCommentId.value = comment.id;
  editCommentBody.value = comment.body;
}

function saveEditedComment(comment) {
  if (!isMyComment(comment)) {
    alert('댓글 수정 권한이 없습니다.');
    return;
  }

  const body = editCommentBody.value.trim();

  if (!body) {
    alert('댓글 내용을 입력해주세요.');
    return;
  }

  comment.body = body;
  comment.updatedAt = Date.now();

  cancelEditComment();
}

function cancelEditComment() {
  editingCommentId.value = null;
  editCommentBody.value = '';
}

function deleteComment(post, comment) {
  if (!isMyComment(comment)) {
    alert('본인이 작성한 댓글만 삭제할 수 있습니다.');
    return;
  }

  if (!confirm('댓글을 삭제하시겠습니까?')) return;

  post.comments = post.comments.filter(
    (item) => item.id !== comment.id,
  );

  if (editingCommentId.value === comment.id) {
    cancelEditComment();
  }
}

function vote(post, key) {
  if (!post.poll || !currentUser.value) return;

  if (!Array.isArray(post.poll.voters)) {
    post.poll.voters = [];
  }

  const voterId = currentUser.value.id;

  if (post.poll.voters.includes(voterId)) {
    alert('이미 투표했습니다.');
    return;
  }

  const voteKey = `${key}Votes`;

  post.poll[voteKey] = (post.poll[voteKey] ?? 0) + 1;
  post.poll.voters.push(voterId);
}

function time(timestamp) {
  const minute = Math.floor((Date.now() - timestamp) / 60000);

  if (minute < 1) return '방금 전';
  if (minute < 60) return `${minute}분 전`;
  if (minute < 1440) return `${Math.floor(minute / 60)}시간 전`;

  return `${Math.floor(minute / 1440)}일 전`;
}

async function ai(mode, prompt) {
  aiBusy.value = true;

  try {
    const response = await fetch('/api/ai', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        mode,
        prompt,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'AI 요청에 실패했습니다.');
    }

    return data.text;
  } catch (error) {
    alert(error.message);
    return '';
  } finally {
    aiBusy.value = false;
  }
}

async function aiDebate(post) {
  if (post.category !== 'debate') {
    return;
  }

  await createAIReply({
    post,
    userMessage: `${post.title}\n${post.body}`,
    triggerType: 'post',
  });
}

async function aiRewrite() {
  if (!form.value.body.trim()) {
    alert('먼저 내용을 입력해주세요.');
    return;
  }

  const text = await ai('rewrite', form.value.body);

  if (text) {
    form.value.body = text;
  }
}

async function submitComment(event) {
  const input = event.target.elements.comment;
  const body = input.value.trim();

  if (!body || !showDetail.value) {
    return;
  }

  input.value = '';

  const success = await addComment(
    showDetail.value,
    body,
  );

  if (!success) {
    input.value = body;
  }
}

watch(
  nickname,
  (value) => {
    if (value) {
      createDailyAIPost();
    }
  },
  { immediate: true },
);

</script>

<template>
  <div
    v-if="!nickname"
    class="login"
    :class="{ entering }"
  >
    <div class="login-card">
      <h2>
        <span>🌿</span>
        죽림고수의 길로 입문하라!
        <span>🌿</span>
      </h2>

      <p>사용할 익명 닉네임을 입력해주세요.</p>

      <div class="nick-input">
        <input
          v-model="draftNick"
          maxlength="10"
          autofocus
          placeholder="닉네임을 입력하세요 (2~10자)"
          @keyup.enter="enter"
        >

        <button
          type="button"
          title="익명 닉네임 자동 완성"
          @click="randomNick"
        >
          🎲
        </button>
      </div>

      <small>
        ✨ Enter 키를 누르면 익명 커뮤니티로 입장합니다.
      </small>
    </div>
  </div>

  <div
    v-else
    class="app-shell"
  >
    <header class="topbar">
      <div
        class="brand"
        @click="active = 'all'"
      >
        🎋
        <b>SSA ROUND</b>
        <span>익명숲</span>
      </div>

      <div class="search">
        <span>⌕</span>

        <input
          v-model="search"
          placeholder="글 제목, 내용, 작성자 검색..."
        >
      </div>

      <div class="top-actions">
        <button
          class="dark"
          @click="showGames = true"
        >
          💣 지뢰찾기
        </button>

        <button
          class="green"
          @click="showGames = true"
        >
          ⚪ AI 오목
        </button>

        <button>🔔</button>

        <button @click="logout">
          🐼 {{ nickname }}
        </button>
      </div>
    </header>

    <div class="layout">
      <aside class="left">
        <section class="panel categories">
          <h3>카테고리</h3>

          <button
            v-for="category in categories"
            :key="category.id"
            :class="{ active: active === category.id }"
            @click="active = category.id"
          >
            <span>
              {{ category.icon }} {{ category.name }}
            </span>

            <em>{{ categoryCounts[category.id] }}</em>
          </button>
        </section>

        <section class="forest-card">
          <h3>죽림고수 배경</h3>
          <small>숲의 비밀</small>

          <b>
            익명으로 자유롭게,<br>
            함께 성장하는 공간
          </b>

          <p>
            모든 대나무숲 이야기는 익명으로 보호됩니다.
          </p>
        </section>
      </aside>

      <main class="content">
        <section class="hero">
          <small>ACTIVE BOARD</small>

          <h1>
            {{
              active === 'all'
                ? '실시간 대나무숲 전체피드'
                : catMap[active]?.name
            }}
          </h1>

          <p>
            {{
              active === 'all'
                ? '지금 이 순간, 익명의 이야기들이 피어나는 공간'
                : '카테고리에 맞는 이야기와 참여형 기능을 즐겨보세요.'
            }}
          </p>
        </section>

        <div class="toolbar">
          <select v-model="sort">
            <option value="latest">최신순</option>
            <option value="popular">인기순</option>
          </select>

          <button
            class="write"
            @click="showWrite = true"
          >
            ✎ 글쓰기
          </button>
        </div>

        <article
          v-for="post in filtered"
          :key="post.id"
          class="post"
          :class="`post-${post.category}`"
          @click="showDetail = post"
        >
          <div class="post-main">
            <div class="meta">
              <b
                :style="{
                  color: catMap[post.category]?.color,
                }"
              >
                {{ catMap[post.category]?.icon }}
                {{ catMap[post.category]?.name }}
              </b>

              <span>👤 {{ post.author }}</span>
              <span>{{ time(post.createdAt) }}</span>
              <span v-if="post.updatedAt">수정됨</span>
            </div>

            <h2>{{ post.title }} 🌿</h2>
            <p>{{ post.body }}</p>

            <div
              v-if="post.poll"
              class="poll"
              @click.stop
            >
              <button @click="vote(post, 'a')">
                <small>선택 A</small>
                <b>{{ post.poll.a }}</b>
                <span>{{ post.poll.aVotes }}표</span>
              </button>

              <button @click="vote(post, 'b')">
                <small>선택 B</small>
                <b>{{ post.poll.b }}</b>
                <span>{{ post.poll.bVotes }}표</span>
              </button>

              <div class="bar">
                <i
                  :style="{
                    width:
                      (
                        post.poll.aVotes /
                        (post.poll.aVotes + post.poll.bVotes || 1) *
                        100
                      ) + '%',
                  }"
                />
              </div>
            </div>

            <div class="stats">
              <button
                type="button"
                @click.stop="toggleLike(post)"
              >
                {{ liked.includes(post.id) ? '♥' : '♡' }}
                {{ post.likes }}
              </button>

              <span>
                💬 {{ post.comments?.length ?? 0 }}
              </span>

              <button
                v-if="post.category === 'debate'"
                type="button"
                :disabled="isAIReplying(post.id)"
                @click.stop="aiDebate(post)"
              >
                {{
                  isAIReplying(post.id)
                    ? '🤖 답변 작성 중...'
                    : '🤖 AI에게 의견 묻기'
                }}
              </button>

              <template v-if="isMyPost(post)">
                <button
                  type="button"
                  @click.stop="startEditPost(post); showDetail = post"
                >
                  ✏ 수정
                </button>

                <button
                  type="button"
                  @click.stop="deletePost(post)"
                >
                  🗑 삭제
                </button>
              </template>
            </div>
          </div>

          <div class="post-art">
            {{ post.image }}
          </div>
        </article>
      </main>

      <aside class="right">
        <section class="panel hot">
          <h3>🔥 실시간 HOT 게시판</h3>

          <div
            v-for="(post, index) in hot"
            :key="post.id"
            @click="showDetail = post"
          >
            <b>#{{ index + 1 }}</b>
            <span>{{ post.title }}</span>
            <em>♥{{ post.likes }}</em>
          </div>
        </section>

        <section class="panel profile">
          <h3>내 정보</h3>

          <div>
            🐼 <b>{{ nickname }}</b>
          </div>

          <button @click="logout">
            닉네임 변경
          </button>

          <blockquote>
            “대나무는 속이 비어있어도,<br>
            강하게 자란다.”
          </blockquote>
        </section>

        <section class="panel safe">
          <h3>🛡 SSA ROUND 익명 안전성</h3>

          <p>
            게시글과 댓글은 브라우저 localStorage에만 저장됩니다.
          </p>

          <b>
            {{ posts.length }} 전체글 ·
            {{
              posts.reduce(
                (total, post) =>
                  total + (post.comments?.length ?? 0),
                0,
              )
            }}
            댓글
          </b>

          <button @click="resetAll">
            로컬 데이터 초기화
          </button>
        </section>
      </aside>
    </div>

    <!-- 글쓰기 모달 -->
    <div
      v-if="showWrite"
      class="modal"
      @click.self="showWrite = false"
    >
      <section class="modal-card">
        <button
          class="close"
          @click="showWrite = false"
        >
          ×
        </button>

        <h2>🌿 익명으로 새 글 등록</h2>

        <select v-model="form.category">
          <option
            v-for="category in categories.slice(1)"
            :key="category.id"
            :value="category.id"
          >
            {{ category.name }}
          </option>
        </select>

        <input
          v-model="form.title"
          placeholder="글 제목을 입력하세요"
        >

        <textarea
          v-model="form.body"
          placeholder="대나무숲에 하고 싶은 이야기를 속삭이세요..."
        />

        <template v-if="form.category === 'balance'">
          <input
            v-model="form.pollA"
            placeholder="선택 A"
          >

          <input
            v-model="form.pollB"
            placeholder="선택 B"
          >
        </template>

        <div class="modal-actions">
          <button
            :disabled="aiBusy"
            @click="aiRewrite"
          >
            ✨ AI 문장 다듬기
          </button>

          <button
            class="green"
            @click="submitPost"
          >
            ➤ 대나무에 매달기
          </button>
        </div>
      </section>
    </div>

    <!-- 게시글 상세 -->
    <div
      v-if="showDetail"
      class="modal"
      @click.self="showDetail = null; cancelEditPost(); cancelEditComment()"
    >
      <section class="modal-card detail">
        <button
          class="close"
          @click="showDetail = null; cancelEditPost(); cancelEditComment()"
        >
          ×
        </button>

        <small>
          {{ catMap[showDetail.category]?.name }}
          · {{ showDetail.author }}
          · {{ time(showDetail.createdAt) }}
          <span v-if="showDetail.updatedAt">
            · 수정됨
          </span>
        </small>

        <div
          v-if="editingPostId === showDetail.id"
          class="post-edit-form"
        >
          <input
            v-model="editPostForm.title"
            maxlength="80"
            placeholder="글 제목"
          >

          <textarea
            v-model="editPostForm.body"
            maxlength="3000"
            placeholder="글 내용"
          />

          <div class="modal-actions">
            <button @click="cancelEditPost">
              취소
            </button>

            <button
              class="green"
              @click="saveEditedPost(showDetail)"
            >
              수정 저장
            </button>
          </div>
        </div>

        <template v-else>
          <h2>{{ showDetail.title }}</h2>

          <p class="body">
            {{ showDetail.body }}
          </p>

          <div
            v-if="isMyPost(showDetail)"
            class="modal-actions"
          >
            <button @click="startEditPost(showDetail)">
              ✏ 게시글 수정
            </button>

            <button @click="deletePost(showDetail)">
              🗑 게시글 삭제
            </button>
          </div>
        </template>

        <div class="comments">
          <h3>
            댓글 {{ showDetail.comments?.length ?? 0 }}
          </h3>

          <div
            v-for="comment in showDetail.comments"
            :key="comment.id"
            class="comment-item"
            :class="{ 'ai-comment': comment.isAI }"
          >
            <b>{{ comment.author }}</b>

            <small>
              {{ time(comment.createdAt) }}
              <span v-if="comment.updatedAt">
                · 수정됨
              </span>
            </small>

            <div v-if="editingCommentId === comment.id">
              <textarea
                v-model="editCommentBody"
                maxlength="500"
                placeholder="댓글 내용"
              />

              <div class="comment-edit-actions">
                <button @click="cancelEditComment">
                  취소
                </button>

                <button @click="saveEditedComment(comment)">
                  저장
                </button>
              </div>
            </div>

            <template v-else>
              <p>{{ comment.body }}</p>

              <div
                v-if="isMyComment(comment)"
                class="comment-owner-actions"
              >
                <button @click="startEditComment(comment)">
                  수정
                </button>

                <button
                  @click="deleteComment(showDetail, comment)"
                >
                  삭제
                </button>
              </div>
            </template>
          </div>

          <div
            v-if="isAIReplying(showDetail.id)"
            class="ai-typing"
          >
            <span>🤖</span>

            <div>
              <b>AI 논객이 생각하는 중입니다</b>
              <p>토론 내용을 읽고 답변을 작성하고 있어요...</p>
            </div>

            <i></i>
            <i></i>
            <i></i>
          </div>

          <form @submit.prevent="submitComment">
            <input
              name="comment"
              autocomplete="off"
              placeholder="익명 댓글을 입력하세요"
            >

            <button>등록</button>
          </form>
        </div>
      </section>
    </div>

    <!-- 미니게임 -->
    <div
      v-if="showGames"
      class="modal"
      @click.self="showGames = false"
    >
      <section class="modal-card games">
        <button
          class="close"
          @click="showGames = false"
        >
          ×
        </button>

        <h2>🎮 미니게임</h2>

        <p>
          지뢰찾기와 AI 오목은 프로젝트 확장용 진입점입니다.
        </p>

        <div class="game-grid">
          <button
            @click="alert('지뢰찾기: 9×9 보드 구현 영역')"
          >
            💣
            <b>지뢰찾기</b>
            <span>9×9 초급 보드</span>
          </button>

          <button
            @click="alert('AI 오목: 휴리스틱 AI 구현 영역')"
          >
            ⚪
            <b>AI 오목</b>
            <span>컴퓨터와 15×15 대결</span>
          </button>
        </div>
      </section>
    </div>
  </div>
</template>