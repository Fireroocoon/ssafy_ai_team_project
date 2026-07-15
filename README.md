# SSA ROUND

Vue 3 + Vite 기반 익명 커뮤니티 데모입니다. 게시글, 댓글, 좋아요, 투표, 닉네임은 브라우저 localStorage에 JSON으로 저장됩니다.

## 실행

```bash
npm install
cp .env.example .env
# .env에 OPENAI_API_KEY 입력
npm run dev
```

- Vue: http://localhost:5173
- AI 프록시 서버: http://localhost:8787
- Vite 개발 서버가 `/api` 요청을 백엔드로 프록시합니다.

## AI 기능

- AI 토론 배틀 게시글에서 `AI 반론`
- 글쓰기 모달에서 `AI 문장 다듬기`
- 키는 프론트엔드에 노출하지 않고 Express 서버의 `.env`에서만 읽습니다.

## 저장 키

- `ssa-round:nickname`
- `ssa-round:posts`
- `ssa-round:liked`
