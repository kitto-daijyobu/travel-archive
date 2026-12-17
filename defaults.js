// ===== 새 여행에 처음 넣어 주는 기본 목록 =====
// 국내용과 해외용이 따로 있어요. 여기를 고쳐도 이미 만든 여행에는 반영되지 않아요 (새 여행부터).
// 모양: { 목록: { 묶음 이름: [항목, ...] } }
// 예약 묶음(RESERVATION)의 항목 중 attach가 붙은 건 나중에 파일·사진을 붙일 수 있어요.
export const DEFAULTS = {
  abroad: {
    check: {
      RESERVATION: ['항공', '숙소', '이심', '기차 · 버스 · 패스', '여행자 보험'],
      DOCUMENTS: ['여권 유효기간 확인', '여권 사본 휴대폰에 저장'],
      MONEY: ['환전', '트래블 카드 충전'],
      APPS: ['교통 앱 설치', '번역 앱 오프라인 저장'],
    },
    pack: {
      ESSENTIALS: ['여권', '지갑 · 카드', '현지 돈'],
      DEVICES: ['휴대폰 충전기', '보조배터리', '멀티 어댑터', '이어폰'],
      CLOTHES: ['잠옷', '속옷', '양말'],
      TOILETRIES: ['칫솔 · 치약', '스킨케어', '선크림'],
      MEDICINE: ['상비약'],
    },
    shop: { GIFTS: [], 'FOR ME': [] },
    wish: { PLACES: [], FOOD: [] },
  },
  domestic: {
    check: {
      RESERVATION: ['숙소', '기차 · 버스', '여행자 보험'],
      ETC: ['날씨 확인'],
    },
    pack: {
      ESSENTIALS: ['신분증', '지갑 · 카드'],
      DEVICES: ['휴대폰 충전기', '보조배터리', '이어폰'],
      CLOTHES: ['잠옷', '속옷', '양말'],
      TOILETRIES: ['칫솔 · 치약', '스킨케어', '선크림'],
    },
    shop: { GIFTS: [], 'FOR ME': [] },
    wish: { PLACES: [], FOOD: [] },
  },
};

// 파일·사진을 붙일 수 있는 예약 항목
export const ATTACHABLE = ['항공', '숙소', '기차 · 버스 · 패스', '기차 · 버스', '여행자 보험'];
