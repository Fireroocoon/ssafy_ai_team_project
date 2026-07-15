import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import OpenAI from 'openai';

import { analyzeText, rewriteText } from '../src/services/moderation.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_, res) => res.json({ ok: true }));

app.post('/api/ai', async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) return res.status(503).json({ error: 'OPENAI_API_KEY가 설정되지 않았습니다.' });
    const { mode = 'debate', prompt = '' } = req.body || {};
    const systemByMode = {
      debate: '너는 친절하지만 논리적인 토론 상대다. 한국어로 5문장 이내로 반론하고, 마지막에 생각할 질문을 하나 던져라.',
      quiz: '너는 SSAFY 학습용 퀴즈 출제자다. 한국어 객관식 문제 1개를 JSON만 반환하라. 형식: {"question":"","choices":["","","",""],"answer":0,"explanation":""}',
      rewrite: '너는 익명 커뮤니티 글쓰기 도우미다. 공격적 표현을 줄이고 자연스럽게 다듬어라. 원문의 의미는 유지하고 결과만 한국어로 반환하라.'
    };
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
      instructions: systemByMode[mode] || systemByMode.debate,
      input: String(prompt).slice(0, 4000)
    });
    res.json({ text: response.output_text });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error?.message || 'AI 요청 실패' });
  }
});

app.listen(process.env.PORT || 8787, () => console.log('SSA ROUND API running on http://localhost:' + (process.env.PORT || 8787)));


app.post('/api/ai', async (req, res) => {
  try {
    const { mode = 'debate', prompt = '' } = req.body || {};

    if (mode === 'moderate') {
      const payload = JSON.parse(prompt || '{}');
      const result = analyzeText(String(payload.text || ''), {
        category: payload.category || 'letter',
        contentType: payload.contentType || 'post'
      });
      return res.json({ ok: true, data: result });
    }

    if (mode === 'rewrite') {
      const payload = JSON.parse(prompt || '{}');
      return res.json({ ok: true, text: rewriteText(String(payload.text || '')) });
    }

    if (mode === 'chat') {
      const payload = JSON.parse(prompt || '{}');
      const incoming = String(payload.message || '');
      return res.json({
        ok: true,
        text: `${incoming}에 맞춰 더 자연스럽고 부드러운 문장으로 다듬은 버전으로 바꿔드릴게요.`
      });
    }

    res.json({ ok: true, text: 'AI 응답' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});