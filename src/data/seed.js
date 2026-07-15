export const categories = [
  { id:'all', name:'전체 글보기', icon:'▦', color:'#16815c' },
  { id:'letter', name:'마음의 편지 (글/그림)', icon:'💌', color:'#ef6b72' },
  { id:'relay', name:'릴레이 톤', icon:'💬', color:'#4d91d8' },
  { id:'debate', name:'AI 토론 배틀', icon:'🤖', color:'#139b78' },
  { id:'quiz', name:'SSA Quiz ~?', icon:'❓', color:'#efa62e' },
  { id:'balance', name:'VS 밸런스 게임', icon:'⚖️', color:'#7567d8' },
  { id:'tips', name:'꿀팁 공유', icon:'💡', color:'#f0b12c' },
  { id:'hobby', name:'취미', icon:'🎨', color:'#865bc7' },
  { id:'coding', name:'코딩 ㅋ', icon:'⌨️', color:'#7557db' }
];
export const seedPosts = [
 {id:'p1',category:'letter',title:'오늘 하루도 수고했어요',body:'여러분 오늘도 정말 수고 많으셨어요. 작은 일에도 최선을 다한 나에게 토닥토닥!',author:'죽림고수123',createdAt:Date.now()-300000,likes:34,comments:[{id:'c1',author:'대나무숲',body:'당신도 수고했어요 🌿',createdAt:Date.now()-100000}],image:'💌'},
 {id:'p2',category:'relay',title:'오늘의 릴레이 톤 : 응원의 한마디!',body:'지친 하루 끝에, 당신에게 전하는 작은 응원 한마디. 댓글로 다음 문장을 이어주세요.',author:'대나무숲',createdAt:Date.now()-900000,likes:21,comments:[],image:'💬'},
 {id:'p3',category:'debate',title:'AI는 인간을 대체할 수 있을까?',body:'AI 기술이 발전하면서 많은 직업이 사라질까 걱정돼요. 여러분의 생각은?',author:'익명고수',createdAt:Date.now()-3600000,likes:67,comments:[],image:'🤖'},
 {id:'p4',category:'quiz',title:'SSA Quiz 3탄! 이번엔 좀 어렵다?',body:'다음 중 대나무가 가장 빨리 자라는 조건은?',author:'퀴즈왕',createdAt:Date.now()-7200000,likes:51,comments:[],image:'❓'},
 {id:'p5',category:'balance',title:'만약 평생 하나의 도구만 쓸 수 있다면?',body:'엄청난 선택의 기로...',author:'밸런스마스터',createdAt:Date.now()-10800000,likes:18,comments:[],image:'⚖️',poll:{a:'마우스 없이 키보드만 사용하기',b:'키보드 없이 마우스만 사용하기',aVotes:25,bVotes:9,voters:[]}},
 {id:'p6',category:'tips',title:'싸피 1학기 관통 프로젝트 A+ 공략집 방출',body:'1. Git 브랜치 전략 미리 정하기\n2. UI 피드백은 2주차 초반부터 받기\n3. README.md 미리 꼼꼼히 쓰기',author:'프로젝트학사',createdAt:Date.now()-18000000,likes:12,comments:[],image:'💡'},
 {id:'p7',category:'coding',title:'Vue computed랑 watch 언제 써요?',body:'둘 다 반응형 값 변화를 다루는데 실무 기준이 궁금합니다.',author:'코딩죽순',createdAt:Date.now()-25000000,likes:8,comments:[],image:'⌨️'}
];
