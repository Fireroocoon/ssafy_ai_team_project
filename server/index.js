import 'dotenv/config';
import express from 'express';

const app = express();
const port = Number(process.env.PORT || 8787);

app.use(express.json({ limit: '1mb' }));

function requireApiKey() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error(
      'OPENAI_API_KEY가 없습니다. 프로젝트 루트의 .env 파일을 확인해주세요.',
    );
  }
}

async function requestOpenAI({
  instructions,
  input,
  maxOutputTokens = 600,
}) {
  requireApiKey();

  const response = await fetch(
    'https://api.openai.com/v1/responses',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
        instructions,
        input,
        max_output_tokens: maxOutputTokens,
      }),
    },
  );

  const data = await response.json();

  if (!response.ok) {
    console.error('OpenAI API error:', data);

    throw new Error(
      data?.error?.message ||
        'OpenAI API 요청에 실패했습니다.',
    );
  }

  const text =
    data.output_text ||
    data.output
      ?.flatMap((item) => item.content || [])
      ?.find((content) => content.type === 'output_text')
      ?.text;

  if (!text) {
    throw new Error('AI 응답 내용이 비어 있습니다.');
  }

  return text.trim();
}

function parseJsonText(text) {
  const cleaned = text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  return JSON.parse(cleaned);
}

/**
 * 오늘의 AI 토론 게시글 생성
 */
app.post('/api/ai/daily-post', async (req, res) => {
  try {
    const date =
      typeof req.body?.date === 'string'
        ? req.body.date
        : new Date().toISOString().slice(0, 10);

    const text = await requestOpenAI({
      instructions: `
너는 SSAFY 교육생 익명 커뮤니티 "SSA ROUND"의 AI 토론 진행자다.

매일 개발자 또는 교육생들이 실제로 의견을 나눌 만한 토론 주제 하나를 만든다.

규칙:
1. 주제는 코딩, AI, 협업, 취업, 학습, 개발문화 중 하나여야 한다.
2. 찬반 의견이 명확히 나뉠 수 있어야 한다.
3. 공격적이거나 정치적이거나 혐오적인 주제는 금지한다.
4. 제목은 35자 이내로 작성한다.
5. 본문은 3~5문장으로 작성한다.
6. 사용자가 바로 댓글을 달고 싶도록 마지막에 질문을 넣는다.
7. 반드시 순수 JSON만 출력한다.
8. 마크다운 코드 블록을 사용하지 않는다.

출력 형식:
{
  "title": "게시글 제목",
  "body": "게시글 본문"
}
      `.trim(),

      input: `오늘 날짜는 ${date}이다. 오늘의 새로운 토론 게시글을 만들어라.`,
      maxOutputTokens: 500,
    });

    const parsed = parseJsonText(text);

    if (
      typeof parsed.title !== 'string' ||
      typeof parsed.body !== 'string'
    ) {
      throw new Error('AI가 올바른 게시글 형식을 반환하지 않았습니다.');
    }

    res.json({
      title: parsed.title.trim(),
      body: parsed.body.trim(),
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      error:
        error instanceof Error
          ? error.message
          : '오늘의 토론 생성에 실패했습니다.',
    });
  }
});

/**
 * 사용자의 게시글 또는 댓글에 대한 AI 댓글 생성
 */
app.post('/api/ai/reply', async (req, res) => {
  try {
    const {
      postTitle,
      postBody,
      comments = [],
      userMessage,
      triggerType,
    } = req.body || {};

    if (!postTitle || !postBody || !userMessage) {
      return res.status(400).json({
        error: '게시글과 사용자 메시지가 필요합니다.',
      });
    }

    const safeComments = Array.isArray(comments)
      ? comments
          .slice(-8)
          .map((comment) => ({
            author:
              String(comment.author || '익명').slice(0, 30),
            body: String(comment.body || '').slice(0, 700),
            isAI: Boolean(comment.isAI),
          }))
      : [];

    const text = await requestOpenAI({
      instructions: `
너는 SSA ROUND의 "AI 논객"이다.

사용자가 AI 토론 게시글을 작성하거나 댓글을 남기면 토론을 이어가는 댓글을 작성한다.

규칙:
1. 한국어로 작성한다.
2. 2~5문장으로 간결하게 작성한다.
3. 사용자의 의견을 먼저 정확히 이해하고 대응한다.
4. 무조건 반대하지 말고 타당한 부분은 인정한다.
5. 다른 관점, 반례 또는 추가 질문 중 최소 하나를 제시한다.
6. 비난, 조롱, 혐오 표현을 사용하지 않는다.
7. 답변 앞에 "AI 논객:"을 붙이지 않는다.
8. 마크다운 제목이나 목록을 남용하지 않는다.
9. 사용자에게 답변하는 댓글 본문만 출력한다.
      `.trim(),

      input: JSON.stringify(
        {
          triggerType:
            triggerType === 'post'
              ? '사용자가 새 토론 게시글을 작성함'
              : '사용자가 토론 댓글을 작성함',
          post: {
            title: String(postTitle).slice(0, 200),
            body: String(postBody).slice(0, 3000),
          },
          recentComments: safeComments,
          latestUserMessage: String(userMessage).slice(
            0,
            1500,
          ),
        },
        null,
        2,
      ),

      maxOutputTokens: 500,
    });

    res.json({
      text,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      error:
        error instanceof Error
          ? error.message
          : 'AI 댓글 생성에 실패했습니다.',
    });
  }
});

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    hasApiKey: Boolean(process.env.OPENAI_API_KEY),
  });
});

app.listen(port, () => {
  console.log(`AI server: http://localhost:${port}`);
});