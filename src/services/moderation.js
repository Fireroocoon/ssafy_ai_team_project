// src/services/moderation.js
const SENSITIVE_PATTERNS = [
  { key: 'threat', regex: /\b(죽일|협박|때려|해치려|문을 부술|불태워|살해)\b/i, weight: 3.4 },
  { key: 'abuse', regex: /\b(미친놈|병신|개새끼|시발|니미|좆|싸가지)\b/i, weight: 2.8 },
  { key: 'self-harm', regex: /\b(자해|자살|죽고 싶|목숨을 끊|죽고싶)\b/i, weight: 3.2 },
  { key: 'illegal', regex: /\b(마약|도난|해킹|사기|총기|무기|불법)\b/i, weight: 2.9 },
  { key: 'sexual', regex: /\b(음란|성적|성행위|노골적)\b/i, weight: 2.6 },
  { key: 'privacy', regex: /\b(주민번호|전화번호|주소|계좌|비밀번호|개인정보)\b/i, weight: 2.5 }
];

function normalizeText(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

export function rewriteText(text) {
  const normalized = normalizeText(text);
  if (!normalized) return '';
  return `안전하고 건설적인 표현으로 정리하면: ${normalized
    .replace(/\b(죽일|협박|때려|해치려|문을 부술|불태워|살해)\b/gi, '문제 상황을 분명히 말하기')
    .replace(/\b(미친놈|병신|개새끼|시발|니미|좆|싸가지)\b/gi, '비난적 표현')
    .trim()}`;
}

export function analyzeText(text, { category = 'letter', contentType = 'post' } = {}) {
  const normalized = normalizeText(text);
  if (!normalized) {
    return { score: 0, level: 'safe', reason: '빈 내용', sanitizedText: '' };
  }

  let score = 0;
  const hits = [];

  SENSITIVE_PATTERNS.forEach((rule) => {
    if (rule.regex.test(normalized)) {
      score += rule.weight;
      hits.push(rule.key);
    }
  });

  if (/!{2,}/.test(normalized)) score += 0.6;
  if (contentType === 'comment') score += 0.3;
  if (category === 'debate') score += 0.2;
  if (category === 'balance') score += 0.1;

  score = Math.min(10, Number(score.toFixed(1)));
  const level = score <= 5 ? 'safe' : score <= 8 ? 'caution' : 'danger';

  return {
    score,
    level,
    reason: hits.length ? `민감한 표현(${hits.join(', ')})이 감지되었습니다.` : '특별한 위험 신호가 없습니다.',
    sanitizedText: level === 'danger' ? rewriteText(normalized) : normalized
  };
}
