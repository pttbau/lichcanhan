const { randomInt } = require('crypto');

const ALLOWED = new Set([
  'Kinh Dịch', 'Trạch Nhật', 'Bát Tự', 'Tử Vi', 'Chiêm tinh phương Tây',
  'Tarot', 'Thần số học', 'Phong thủy', 'Lenormand'
]);
const TAROT_MAJOR = ['The Fool','The Magician','The High Priestess','The Empress','The Emperor','The Hierophant','The Lovers','The Chariot','Strength','The Hermit','Wheel of Fortune','Justice','The Hanged Man','Death','Temperance','The Devil','The Tower','The Star','The Moon','The Sun','Judgement','The World'];
const TAROT_SUITS = ['Wands','Cups','Swords','Pentacles'];
const TAROT_RANKS = ['Ace','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Page','Knight','Queen','King'];
const TAROT_DECK = [...TAROT_MAJOR, ...TAROT_SUITS.flatMap(s => TAROT_RANKS.map(r => r + ' of ' + s))];
const LENORMAND_DECK = ['Rider','Clover','Ship','House','Tree','Clouds','Snake','Coffin','Bouquet','Scythe','Whip','Birds','Child','Fox','Bear','Stars','Stork','Dog','Tower','Garden','Mountain','Crossroads','Mice','Heart','Ring','Book','Letter','Man','Woman','Lily','Sun','Moon','Key','Fish','Anchor','Cross'];

function normalize(value) {
  return String(value || '').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
function sample(deck, count) {
  const copy = deck.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}
function routeQuestion(question) {
  const q = normalize(question);
  const dateSpecific = /ngay nao|chon ngay|ngay gio|gio nao|thoi diem|vao ngay|ngay (\d|mai|kia)|khai truong|ky ket|xuat hanh|bat dau vao/.test(q);
  if (dateSpecific) return {
    methods: ['Trạch Nhật'],
    reason: 'Câu hỏi tập trung vào ngày hoặc thời điểm thực hiện một việc, nên Trạch Nhật là phương pháp sát nhất để xem xét ngày giờ. Không cần tương tác trước.',
    interactiveMethod: null
  };

  const relationship = /tinh cam|moi quan he|nguoi ay|crush|hen ho|ban be|gia dinh|doi tac|hop nhau|tuong hop/.test(q);
  const decision = /co nen|nen khong|nen hay khong|quyet dinh|lua chon|co nen tiep tuc|nen chon|nen lam/.test(q);
  const shortTerm = /sap toi|thoi gian toi|dien bien|ket qua|trong (vai|1|2|3|mot|hai|ba) (ngay|tuan|thang)|co xay ra|lieu co/.test(q);
  const space = /phong|nha cua|khong gian|huong nha|bo tri|ban hoc|giuong|noi that/.test(q);
  const numbers = /than so|con so|nam ca nhan|ngay sinh|ten goi/.test(q);
  const personal = /ban than|tinh cach|ban menh|la so|van trinh|tong quan|su nghiep|hoc tap|con duong hoc/.test(q);

  if (relationship) return {
    methods: ['Tarot', 'Tử Vi'],
    reason: 'Tarot giúp soi chiếu trạng thái cảm xúc và góc nhìn hiện tại; Tử Vi bổ sung bối cảnh chủ đề quan hệ theo hồ sơ nếu dữ liệu đủ.',
    interactiveMethod: 'Tarot'
  };
  if (shortTerm) return {
    methods: ['Lenormand', 'Kinh Dịch'],
    reason: 'Lenormand phù hợp để nhìn các xu hướng thực tế trong ngắn hạn; Kinh Dịch bổ sung góc nhìn về chiều hướng và cách ứng xử.',
    interactiveMethod: 'Lenormand'
  };
  if (decision) return {
    methods: ['Kinh Dịch', 'Tarot'],
    reason: 'Kinh Dịch phù hợp khi cần cân nhắc nên hay không nên và điểm chuyển biến của quyết định; Tarot bổ sung góc nhìn về tâm thế hiện tại.',
    interactiveMethod: 'Kinh Dịch'
  };
  if (space) return {
    methods: ['Phong thủy', 'Bát Tự'],
    reason: 'Phong thủy tập trung vào không gian, hướng và cách bố trí; Bát Tự chỉ đóng vai trò bối cảnh ngũ hành cá nhân nếu hồ sơ có dữ liệu phù hợp.',
    interactiveMethod: null
  };
  if (numbers) return {
    methods: ['Thần số học'],
    reason: 'Câu hỏi xoay quanh ngày sinh, tên hoặc chu kỳ cá nhân nên Thần số học là hệ thống trực tiếp nhất.',
    interactiveMethod: null
  };
  if (personal) return {
    methods: ['Bát Tự', 'Tử Vi', 'Thần số học'],
    reason: 'Bát Tự cung cấp góc nhìn ngũ hành và xu hướng nền; Tử Vi mở rộng các lĩnh vực cuộc sống; Thần số học bổ sung nhịp chu kỳ cá nhân.',
    interactiveMethod: null
  };
  return {
    methods: ['Tarot', 'Kinh Dịch'],
    reason: 'Khi câu hỏi còn mở và chưa chỉ rõ một phép tính cố định, Tarot giúp soi chiếu khía cạnh hiện tại còn Kinh Dịch gợi mở cách nhìn về lựa chọn và biến chuyển.',
    interactiveMethod: 'Tarot'
  };
}
function drawTarot() {
  const cards = sample(TAROT_DECK, 3);
  const positions = ['Bối cảnh hiện tại', 'Điều cần chú ý', 'Gợi ý hướng đi'];
  return { method: 'Tarot', result: cards.map((name, i) => `Vị trí ${i + 1} – ${positions[i]}: ${name}`).join('\n') };
}
function drawLenormand() {
  const cards = sample(LENORMAND_DECK, 3);
  const positions = ['Tình hình hiện tại', 'Diễn biến gần', 'Xu hướng/kết quả'];
  return { method: 'Lenormand', result: cards.map((name, i) => `Vị trí ${i + 1} – ${positions[i]}: ${name}`).join('\n') };
}
function castIChing() {
  const labels = {6:'Lão âm (âm động)',7:'Thiếu dương',8:'Thiếu âm',9:'Lão dương (dương động)'};
  const lines = Array.from({length:6}, () => {
    const tosses = Array.from({length:3}, () => randomInt(2));
    const total = tosses.reduce((sum, v) => sum + (v ? 3 : 2), 0);
    return {tosses,total,label:labels[total]};
  });
  const trigramNames = {'111':'Càn','110':'Đoài','101':'Ly','100':'Chấn','011':'Tốn','010':'Khảm','001':'Cấn','000':'Khôn'};
  const bits = lines.map(x => x.total === 7 || x.total === 9 ? '1' : '0');
  const lower = bits.slice(0,3).join('');
  const upper = bits.slice(3,6).join('');
  const changedBits = lines.map((x,i) => (x.total === 6 || x.total === 9) ? (bits[i] === '1' ? '0' : '1') : bits[i]);
  const changedLower = changedBits.slice(0,3).join('');
  const changedUpper = changedBits.slice(3,6).join('');
  const lineText = lines.map((x,i) => `Hào ${i+1} (từ dưới lên): ${x.tosses.map(v => v ? 'Ngửa' : 'Sấp').join(' – ')}; tổng ${x.total} – ${x.label}`).join('\n');
  return {
    method: 'Kinh Dịch',
    result: lineText + `\nQuẻ chủ: ${trigramNames[upper]} trên ${trigramNames[lower]} (thượng quái ${trigramNames[upper]}, hạ quái ${trigramNames[lower]}).\nQuẻ biến: ${trigramNames[changedUpper]} trên ${trigramNames[changedLower]} (sau khi đổi các hào động).`
  };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'Gemini chưa được cấu hình. Hãy kiểm tra GEMINI_API_KEY trong Vercel Preview.' });

  const body = req.body || {};
  const question = typeof body.question === 'string' ? body.question.trim() : '';
  const rawContext = body.context && typeof body.context === 'object' ? body.context : {};
  const subject = rawContext.subject === 'other' ? 'other' : 'self';
  const rawProfile = rawContext.profile && typeof rawContext.profile === 'object' ? rawContext.profile : {};
  const profile = {
    birthDate: typeof rawProfile.birthDate === 'string' ? rawProfile.birthDate.slice(0,20) : '',
    birthTime: typeof rawProfile.birthTime === 'string' ? rawProfile.birthTime.slice(0,10) : '',
    birthPlace: typeof rawProfile.birthPlace === 'string' ? rawProfile.birthPlace.slice(0,120) : '',
    name: typeof rawProfile.name === 'string' ? rawProfile.name.slice(0,80) : ''
  };
  const rawCalendar = subject === 'self' && rawContext.calendarProfile && typeof rawContext.calendarProfile === 'object' ? rawContext.calendarProfile : {};
  const calendarProfile = {
    gender: typeof rawCalendar.gender === 'string' ? rawCalendar.gender.slice(0,20) : '',
    birthYear: Number.isInteger(rawCalendar.birthYear) ? rawCalendar.birthYear : null,
    zodiacYear: typeof rawCalendar.zodiacYear === 'string' ? rawCalendar.zodiacYear.slice(0,40) : '',
    dayMaster: typeof rawCalendar.dayMaster === 'string' ? rawCalendar.dayMaster.slice(0,40) : '',
    usefulElements: Array.isArray(rawCalendar.usefulElements) ? rawCalendar.usefulElements.filter(x => typeof x === 'string').slice(0,5) : [],
    favorableElements: Array.isArray(rawCalendar.favorableElements) ? rawCalendar.favorableElements.filter(x => typeof x === 'string').slice(0,5) : [],
    personalYear: Number.isInteger(rawCalendar.personalYear) ? rawCalendar.personalYear : null
  };
  if (!question || question.length > 2000) return res.status(400).json({error:'Câu hỏi cần có nội dung và không vượt quá 2.000 ký tự.'});

  const route = routeQuestion(question);
  const interaction = route.interactiveMethod === 'Tarot' ? drawTarot()
    : route.interactiveMethod === 'Lenormand' ? drawLenormand()
    : route.interactiveMethod === 'Kinh Dịch' ? castIChing() : null;
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const prompt = [
    'Bạn là trợ lý luận giải tổng hợp cho Lịch Cá Nhân 2027, diễn giải các hệ thống biểu tượng/truyền thống theo hướng văn hóa và tự phản tỉnh.',
    'Thực hiện đúng trình tự: (1) ghi nhận các phương pháp được điều phối và lý do; (2) đọc đúng kết quả tương tác mô phỏng đã cung cấp nếu có; (3) luận giải tổng hợp, trả lời trực tiếp câu hỏi ngay ở câu mở đầu.',
    'Không tự đổi, thêm hoặc bịa phương pháp, lá bài, hào, quẻ, vị trí hành tinh hay dữ liệu tính toán. Không khẳng định đây là khoa học hoặc dự đoán chắc chắn.',
    'Nếu thiếu dữ liệu cho một hệ thống, hãy nêu giới hạn thay vì tự tạo lá số. Không tự suy đoán giờ sinh hoặc nơi sinh khi để trống.',
    'Nếu có dữ liệu hồ sơ lịch cá nhân, hãy dùng đúng dữ liệu đó làm bối cảnh; không nói hồ sơ trống. Chỉ dùng hồ sơ cá nhân khi subject=self. Dữ liệu người khác chỉ dùng cho yêu cầu hiện tại.',
    'Không đưa lời khuyên quyết định thay người dùng về sức khỏe, pháp lý, tài chính hoặc an toàn; ưu tiên kiểm tra thực tế với quyết định quan trọng.',
    'Trả lời bằng tiếng Việt, ngắn gọn nhưng đủ ý. Cấu trúc phần luận giải: Kết luận trực tiếp; Phân tích kết hợp; Điểm cần lưu ý; một câu nhắc rằng quyết định thực tế vẫn do người hỏi chủ động.',
    'Phương pháp đã được bộ điều phối chọn: ' + route.methods.join(', '),
    'Lý do lựa chọn: ' + route.reason,
    'Kết quả tương tác mô phỏng do máy chủ tạo ngẫu nhiên: ' + (interaction ? JSON.stringify(interaction) : 'Không cần tương tác trước.'),
    'Hồ sơ người hỏi: ' + JSON.stringify(profile),
    'Dữ liệu lịch cá nhân (chỉ dùng cho chính chủ): ' + (subject === 'self' ? JSON.stringify(calendarProfile) : 'Không áp dụng.'),
    'Câu hỏi: ' + question
  ].join('\n\n');

  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      headers: {'Content-Type':'application/json','x-goog-api-key':apiKey},
      body: JSON.stringify({
        contents: [{role:'user',parts:[{text:prompt}]}],
        generationConfig: {temperature:0.55,maxOutputTokens:1600}
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const googleError = data && data.error ? data.error : {};
      const safeMessage = typeof googleError.message === 'string'
        ? googleError.message.replace(/AIza[0-9A-Za-z_-]{20,}/g,'[REDACTED]').slice(0,500) : '';
      console.error('[Gemini API error]', JSON.stringify({
        httpStatus:response.status,
        googleStatus:typeof googleError.status === 'string' ? googleError.status.slice(0,80) : '',
        message:safeMessage
      }));
      const status = response.status === 429 ? 429 : response.status === 403 ? 403 : 502;
      return res.status(status).json({error: response.status === 429
        ? 'Gemini đang hết hạn mức miễn phí hoặc bị giới hạn tốc độ. Hãy thử lại sau.'
        : response.status === 403
          ? 'Dự án Google hiện không được cấp quyền gọi API này ở Free Tier. Ứng dụng không tự nâng cấp hoặc chuyển sang trả phí.'
          : response.status === 404
            ? 'Không tìm thấy model Gemini được cấu hình. Cần kiểm tra tên model trong Vercel Preview.'
            : response.status === 400
              ? 'Gemini không chấp nhận yêu cầu. Cần kiểm tra cấu hình model hoặc định dạng yêu cầu.'
              : 'Gemini tạm thời không xử lý được yêu cầu. Vui lòng thử lại sau.'});
    }
    const text = (data.candidates?.[0]?.content?.parts || []).map(part => part.text || '').join('\n').trim();
    if (!text) return res.status(502).json({error:'Gemini không trả về nội dung. Hãy thử lại.'});
    return res.status(200).json({
      text, model, methods:route.methods, reason:route.reason,
      interactiveMethods:interaction ? [{method:interaction.method,suggestedCount:interaction.method==='Kinh Dịch'?6:3}] : [],
      interaction
    });
  } catch {
    return res.status(502).json({error:'Không thể kết nối Gemini lúc này. Hãy kiểm tra mạng và thử lại.'});
  }
};