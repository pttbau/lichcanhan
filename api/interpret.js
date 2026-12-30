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

function requestedMonth(question) {
  const q = normalize(question);
  const m = q.match(/thang\s+(\d{1,2})\s*(?:\/|nam\s+)?\s*(20\d{2})?/);
  if (!m) return null;
  const month = Number(m[1]);
  const year = Number(m[2] || 2027);
  return month >= 1 && month <= 12 ? {month, year} : null;
}
function formatCalendarDate(day) {
  const date = String(day.d).padStart(2,'0') + '/' + String(day.m).padStart(2,'0') + '/' + day.y;
  const lunar = String(day.ld).padStart(2,'0') + '/' + String(day.lm).padStart(2,'0');
  return {date, weekday:day.wd, lunar, canchi:day.canchiD, element:day.elemD, score:day.score, tier:day.tierLbl, good:Array.isArray(day.good)?day.good:[], avoid:Array.isArray(day.avoid)?day.avoid:[], tags:Array.isArray(day.tags)?day.tags:[], hours:day.hours || ''};
}
function buildTracNhatDates(days) {
  const eligible = days.filter(d => Array.isArray(d.tags) && d.tags.includes('hoc_tap') && Number.isFinite(d.score))
    .sort((x,y)=>y.score-x.score || x.key.localeCompare(y.key));
  const recommended = eligible.slice(0,5).map(formatCalendarDate);
  const avoid = days.filter(d=>Number.isFinite(d.score)).sort((x,y)=>x.score-y.score || x.key.localeCompare(y.key)).slice(0,3).map(formatCalendarDate);
  return {recommended_dates:recommended,avoid_dates:avoid};
}
function validateCalendarDays(question, context) {
  const target = requestedMonth(question);
  if (!target) return {ok:false, warning:'Không xác định được tháng/năm cần xem từ câu hỏi. Hãy ghi rõ, ví dụ: tháng 01/2027.'};
  const days = Array.isArray(context.calendar_days) ? context.calendar_days : [];
  const matching = days.filter(d => d && Number(d.m)===target.month && Number(d.y)===target.year);
  const expected = new Date(Date.UTC(target.year,target.month,0)).getUTCDate();
  const uniqueDays = new Set(matching.map(d=>Number(d.d)));
  if (matching.length !== expected || uniqueDays.size !== expected || Array.from({length:expected},(_,i)=>i+1).some(d=>!uniqueDays.has(d))) return {ok:false, warning:'Dữ liệu calendar_days cho tháng ' + String(target.month).padStart(2,'0') + '/' + target.year + ' chưa đầy đủ hoặc có ngày trùng (cần đủ ' + expected + ' ngày riêng biệt). Không thể kết luận Trạch Nhật.'};
  const required = ['d','m','y','wd','ld','lm','canchiD','elemD','score','tierLbl','tags'];
  if (matching.some(d=>required.some(k=>d[k]===undefined || d[k]===null))) return {ok:false, warning:'Dữ liệu calendar_days còn thiếu trường ngày, âm lịch, Can Chi, ngũ hành hoặc điểm/nhãn. Không thể kết luận Trạch Nhật.'};
  return {ok:true,target,days:matching.sort((x,y)=>x.d-y.d)};
}
function renderTracNhatEvidence(result) {
  const line = d => '- ' + d.date + ' (' + d.weekday + ') · Âm lịch ' + d.lunar + ' · ' + d.canchi + ' · Ngũ hành ' + d.element + ' · ' + d.score + '/100 — ' + d.tier + '. Lý do: ' + (d.good[0] || 'Điểm và nhãn theo dữ liệu lịch').replace(/[. ]+$/,'') + '. Khung giờ dữ liệu: ' + (d.hours || 'không có dữ liệu') + '.';
  return '\n\n## Trạch Nhật — các ngày đối chiếu trực tiếp từ calendar_days\n### ' + result.recommended_dates.length + ' ngày có điểm phù hợp học tập/thi cử cao nhất\n' +
    result.recommended_dates.map(line).join('\n') +
    '\n\n### 3 ngày có điểm thấp nhất nên cân nhắc tránh\n' +
    result.avoid_dates.map(d=>'- ' + d.date + ' (' + d.weekday + ') · Âm lịch ' + d.lunar + ' · ' + d.canchi + ' · Ngũ hành ' + d.element + ' · ' + d.score + '/100 — ' + d.tier + '. Lưu ý: ' + (d.avoid[0] || 'Điểm ngày thấp theo dữ liệu lịch').replace(/[. ]+$/,'') + '.').join('\n') +
    '\n\n*Lưu ý bản mệnh: dữ liệu lịch hiện không có lá số Bát Tự đã kiểm chứng; vì vậy không khẳng định ngày nào hợp/xung với Nhật chủ hoặc Dụng thần cá nhân.*';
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
  const has = (re) => re.test(q);
  const dateSpecific = has(/\b(ngay nao|chon ngay|ngay gio|gio nao|thoi diem|vao ngay|ngay \d|ngay mai|ngay kia|khai truong|ky ket|xuat hanh|cat toc|di xa|di chuyen|hen gap|bat dau vao)\b/);
  const bazi = has(/\b(bat tu|dung than|hy than|dung than|ngu hanh|nhat chu|menh cuc|van han|dai van|luu nien)\b/);
  const astrology = has(/\b(cung hoang dao|ban do sao|chiem tinh|hanh tinh|sao moc|sao tho|sao kim|mercury|sao thuy|saturn|transit|cung moc|cung mat trang)\b/);
  const numerology = has(/\b(than so hoc|nam ca nhan|con so chu dao|duong doi|su menh|ngay sinh|tan so)\b/);
  const fengshui = has(/\b(phong thuy|huong nha|huong ban|bo tri|sap xep|khong gian song|phong ngu|ban hoc|mau sac|cua chinh)\b/);
  const relationship = has(/\b(tinh cam|moi quan he|nguoi ay|crush|hen ho|ban be|gia dinh|doi tac|ket hon|hop nhau|tuong hop)\b/);
  const career = has(/\b(su nghiep|cong viec|nghe nghiep|thuc tap|phong van|thang tien|kinh doanh)\b/);
  const study = has(/\b(hoc tap|thi cu|thi cu|hoc hanh|nganh hoc|truong hoc|ket qua hoc|ky thi)\b/);
  const decision = has(/\b(co nen|nen khong|nen hay khong|quyet dinh|lua chon|tiep tuc hay|co nen tiep tuc|nen chon|nen lam|co nen lam)\b/);
  const shortTerm = has(/\b(sap toi|thoi gian toi|dien bien|ket qua|trong vai ngay|trong vai tuan|trong vai thang|co xay ra|lieu co|gan day)\b/);
  const lifeOverview = has(/\b(tong quan|van trinh|nam 2027|nam nay|thang nay|tuong lai|ban than|tinh cach|dinh huong|phat trien ban than)\b/);

  // Date/time questions are a hard priority: Trạch Nhật must lead.
  if (dateSpecific) return {
    methods:['Trạch Nhật'],
    reason:'Câu hỏi gắn với một ngày, giờ hoặc hoạt động cụ thể nên Trạch Nhật là phương pháp chính. Không cần tương tác trước.',
    interactiveMethod:null
  };

  const methods = [];
  if (bazi || (lifeOverview && !numerology)) methods.push('Bát Tự');
  if (career || relationship || lifeOverview) methods.push('Tử Vi');
  if (astrology && (relationship || lifeOverview)) methods.push('Chiêm tinh phương Tây');
  if (numerology) methods.push('Thần số học');
  if (fengshui) methods.push('Phong thủy');

  let interactiveMethod = null;
  if (decision) {
    if (shortTerm && !relationship) {
      methods.unshift('Lenormand');
      interactiveMethod = 'Lenormand';
    } else {
      methods.unshift('Kinh Dịch');
      interactiveMethod = 'Kinh Dịch';
    }
    if (relationship && methods.length < 3) methods.push('Tarot');
  } else if (relationship) {
    methods.unshift('Tarot');
    interactiveMethod = 'Tarot';
  } else if (shortTerm) {
    methods.unshift('Lenormand');
    interactiveMethod = 'Lenormand';
  }

  // Choose only the closest 1–3 methods, with no unrelated filler.
  const unique = [...new Set(methods)].slice(0,3);
  if (!unique.length) {
    if (bazi) unique.push('Bát Tự');
    else if (study || career) unique.push('Tử Vi','Thần số học');
    else { unique.push('Tarot'); interactiveMethod = 'Tarot'; }
  }
  if (interactiveMethod && !unique.includes(interactiveMethod)) {
    if (unique.length === 3) unique.pop();
    unique.unshift(interactiveMethod);
  }
  return {
    methods:unique.slice(0,3),
    reason:interactiveMethod === 'Kinh Dịch'
      ? 'Câu hỏi thiên về cân nhắc lựa chọn hoặc bước ngoặt; Kinh Dịch làm trục chính để soi chiều hướng, kết hợp các phương pháp nền phù hợp với chủ đề.'
      : interactiveMethod === 'Lenormand'
        ? 'Câu hỏi cần xem diễn biến thực tế trong ngắn hạn; Lenormand là phương pháp tương tác chính, kết hợp tối đa hai góc nhìn nền sát chủ đề.'
        : interactiveMethod === 'Tarot'
          ? 'Câu hỏi có yếu tố cảm xúc hoặc quan hệ; Tarot giúp soi chiếu trạng thái hiện tại, kết hợp phương pháp nền phù hợp nếu cần.'
          : 'Câu hỏi phù hợp với các phương pháp tính toán hoặc phân tích nền đã chọn; không cần tương tác trước.',
    interactiveMethod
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
  const body = req.body || {};
  const question = typeof body.question === 'string' ? body.question.trim() : '';
  const rawContext = body.context && typeof body.context === 'object' ? body.context : {};
  const subject = rawContext.subject === 'other' ? 'other' : 'self';
  const rawProfile = rawContext.profile && typeof rawContext.profile === 'object' ? rawContext.profile : {};
  const profile = {
    name: typeof rawProfile.name === 'string' ? rawProfile.name.slice(0,80) : '',
    birthDate: typeof rawProfile.birthDate === 'string' ? rawProfile.birthDate.slice(0,20) : '',
    birthTime: typeof rawProfile.birthTime === 'string' ? rawProfile.birthTime.slice(0,10) : '',
    birthPlace: typeof rawProfile.birthPlace === 'string' ? rawProfile.birthPlace.slice(0,120) : ''
  };
  const rawCalendar = subject === 'self' && rawContext.calendarProfile && typeof rawContext.calendarProfile === 'object' ? rawContext.calendarProfile : {};
  const calendarProfile = {
    gender: typeof rawCalendar.gender === 'string' ? rawCalendar.gender.slice(0,20) : '',
    birthYear: Number.isInteger(rawCalendar.birthYear) ? rawCalendar.birthYear : null,
    zodiacYear: typeof rawCalendar.zodiacYear === 'string' ? rawCalendar.zodiacYear.slice(0,40) : '',
    dayMaster: typeof rawCalendar.dayMaster === 'string' ? rawCalendar.dayMaster.slice(0,40) : '',
    usefulElements: Array.isArray(rawCalendar.usefulElements) ? rawCalendar.usefulElements.filter(x => typeof x === 'string').slice(0,5) : [],
    favorableElements: Array.isArray(rawCalendar.favorableElements) ? rawCalendar.favorableElements.filter(x => typeof x === 'string').slice(0,5) : [],
    personalYear: Number.isInteger(rawCalendar.personalYear) ? rawCalendar.personalYear : null,
    birthPlace: typeof rawCalendar.birthPlace === 'string' ? rawCalendar.birthPlace.slice(0,120) : ''
  };
  if (!question || question.length > 2000) return res.status(400).json({error:'Câu hỏi cần có nội dung và không vượt quá 2.000 ký tự.'});

  const route = routeQuestion(question);
  const calendarCheck = route.methods.includes('Trạch Nhật') ? (subject === 'self' ? validateCalendarDays(question, rawContext) : {ok:false, warning:'Trạch Nhật cá nhân chỉ sử dụng calendar_days của hồ sơ chính chủ. Với hồ sơ người khác, chưa có bộ dữ liệu lịch riêng nên không thể đưa ra ngày tốt/xấu cá nhân.'}) : null;
  if (body.phase === 'route' && calendarCheck && !calendarCheck.ok) {
    return res.status(200).json({phase:'choice',methods:route.methods,reason:route.reason,interactiveMethods:[],needsInteraction:false,missing_data_warning:calendarCheck.warning});
  }
  const interactiveMethods = route.methods.filter(method => ['Kinh Dịch','Tarot','Lenormand'].includes(method));
  if (body.phase === 'route') {
    return res.status(200).json({
      phase:'choice', methods:route.methods, reason:route.reason,
      interactiveMethods, needsInteraction:interactiveMethods.length > 0
    });
  }

  if (calendarCheck && !calendarCheck.ok) return res.status(422).json({error:calendarCheck.warning,missing_data_warning:calendarCheck.warning});
  const tracNhatEvidence = calendarCheck && calendarCheck.ok ? buildTracNhatDates(calendarCheck.days) : null;
  if (tracNhatEvidence && (tracNhatEvidence.recommended_dates.length < 3 || tracNhatEvidence.avoid_dates.length < 2)) {
    const warning = 'Dữ liệu lịch không đủ ít nhất 3 ngày phù hợp học tập và 2 ngày cần tránh. Hệ thống không tự bổ sung ngày.';
    return res.status(422).json({error:warning,missing_data_warning:warning});
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'Gemini chưa được cấu hình. Hãy kiểm tra GEMINI_API_KEY trong Vercel Preview.' });
  const submittedResults = Array.isArray(body.interactionResults) ? body.interactionResults : [];
  const resultMap = new Map(submittedResults.map(item => [item && item.method, item]));
  const missingMethods = interactiveMethods.filter(method => {
    const item = resultMap.get(method);
    return !item || typeof item.result !== 'string' || !item.result.trim();
  });
  if (missingMethods.length) {
    return res.status(400).json({error:'Chưa có đủ kết quả tương tác cho: ' + missingMethods.join(', ') + '.'});
  }
  const interactionResults = interactiveMethods.map(method => resultMap.get(method));
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const prompt = [
    'VAI TRÒ: Bạn là chuyên gia tư vấn tổng hợp của Lịch Cá Nhân 2027. Trả lời bằng tiếng Việt, gần gũi, rõ ràng, có tính tham khảo và định hướng tích cực.',
    'QUY TRÌNH: Bộ điều phối ở máy chủ đã chọn sẵn 1–3 phương pháp phù hợp. Bạn đang ở bước LUẬN GIẢI, không được tự chọn lại, thêm, bỏ hoặc thay thế phương pháp. Không trình bày suy luận nội bộ hay tạo ra một lựa chọn phương pháp mới.',
    'MỞ ĐẦU: Trả lời trực diện câu hỏi ngay câu đầu: nêu xu hướng, điều nên/không nên hoặc kết luận có điều kiện phù hợp với câu hỏi. Không khẳng định chắc chắn tương lai.',
    'TỔNG HỢP: Liên kết các phương pháp đã chọn thành một câu chuyện logic, không tách thành các đoạn rời rạc. Chỉ dùng thông tin thực sự có trong hồ sơ và kết quả tương tác. Nếu có kết quả tương tác, phải diễn giải đúng lá/quẻ/hào và vị trí đã cung cấp; tuyệt đối không tự rút thêm.',
    'GIỚI HẠN DỮ LIỆU: Không tự bịa lá số Tử Vi, trụ Bát Tự, vị trí hành tinh, cung mọc, góc chiếu hoặc phép tính Thần số học chưa được tính và xác minh. Ngày giờ/nơi sinh chỉ là dữ liệu đầu vào, không đồng nghĩa đã có lá số chính xác. Nếu thiếu dữ liệu hoặc chưa có công cụ tính, nói rõ giới hạn và không giả vờ đã tính.',
    'HỒ SƠ: Chỉ dùng hồ sơ cá nhân mặc định khi subject=self. Hồ sơ chính chủ là nữ, sinh 09/09/2007 lúc 06:40 tại Hải Phòng, Việt Nam; các trường mệnh lý khác chỉ dùng nếu được cung cấp rõ trong dữ liệu. Không tự suy diễn thêm. Khi subject=other, tuyệt đối không dùng dữ liệu chính chủ; hồ sơ người khác chỉ dùng cho câu hỏi hiện tại.',
    'TƯƠNG TÁC: Chỉ diễn giải các kết quả thực tế được giao diện gửi lên. Mỗi phương pháp tương tác đã chọn phải có đúng một kết quả. Không tự mô phỏng, rút thêm, gieo thêm hoặc thay đổi dữ liệu. Kết quả do người dùng tự thao tác hay web mô phỏng được đánh dấu trong từng object.',
    'AN TOÀN VÀ TÍNH THAM KHẢO: Đây là hệ thống biểu tượng/truyền thống để tham khảo và tự phản tỉnh, không phải kết luận khoa học hay bảo đảm dự đoán. Với sức khỏe, pháp lý, tài chính, an toàn hoặc quyết định hệ trọng, không thay thế thông tin chuyên môn và kiểm chứng thực tế.',
    'TRÌNH BÀY: Gọn, dễ đọc trên điện thoại, dùng tiêu đề ngắn hoặc gạch đầu dòng. Cấu trúc: Kết luận trực tiếp; Luận giải kết hợp; Điều nên lưu ý; kết thúc bằng một câu nhắc rằng quyết định thực tế vẫn do người hỏi chủ động.',
    'PHƯƠNG PHÁP ĐÃ ĐƯỢC CHỌN: ' + route.methods.join(', '),
    'LÝ DO ĐIỀU PHỐI: ' + route.reason,
    'KẾT QUẢ TƯƠNG TÁC ĐẦY ĐỦ: ' + (interactionResults.length ? JSON.stringify(interactionResults) : 'Không cần tương tác trước.'),
    'HỒ SƠ NGƯỜI HỎI: ' + JSON.stringify(profile),
    'DỮ LIỆU HỒ SƠ LỊCH CÁ NHÂN (chỉ khi subject=self): ' + (subject === 'self' ? JSON.stringify(calendarProfile) : 'Không áp dụng.'),
    'DỮ LIỆU TRẠCH NHẬT: ' + (tracNhatEvidence ? JSON.stringify(tracNhatEvidence) : 'Không áp dụng.'),
    'QUY TẮC TRẠCH NHẬT BẮT BUỘC: Chỉ dùng calendar_days do máy chủ kiểm tra. Không tự tạo Can Chi, âm lịch, ngũ hành, điểm, nhãn hoặc ngày. Danh sách ngày đã được máy chủ chọn từ dữ liệu, phải giữ nguyên chính xác. Không tuyên bố hợp/xung Nhật chủ hoặc Dụng thần nếu không có lá số Bát Tự đã kiểm chứng.',
    'CÂU HỎI: ' + question
  ].join('\n\n');

  try {
    const requestUrl = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent';
    const requestOptions = {
      method: 'POST',
      headers: {'Content-Type':'application/json','x-goog-api-key':apiKey},
      body: JSON.stringify({
        contents: [{role:'user',parts:[{text:prompt}]}],
        generationConfig: {temperature:0.55,maxOutputTokens:1600}
      })
    };
    // Retry only transient Google overload/server errors; never switch model or paid tier.
    let response;
    let data = {};
    for (let attempt = 0; attempt < 3; attempt++) {
      response = await fetch(requestUrl, requestOptions);
      data = await response.json().catch(() => ({}));
      if (response.ok || ![500, 502, 503, 504].includes(response.status) || attempt === 2) break;
      await new Promise(resolve => setTimeout(resolve, 700 * (attempt + 1)));
    }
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
              : response.status === 503
                ? 'Model Gemini đang quá tải (503) dù hệ thống đã tự thử lại. Đây là lỗi tạm thời từ Google; hãy thử lại sau vài phút.'
                : 'Gemini tạm thời gặp lỗi máy chủ. Vui lòng thử lại sau.'});
    }
    const text = (data.candidates?.[0]?.content?.parts || []).map(part => part.text || '').join('\n').trim();
    if (!text) return res.status(502).json({error:'Gemini không trả về nội dung. Hãy thử lại.'});
    const finalText = tracNhatEvidence ? text + renderTracNhatEvidence(tracNhatEvidence) : text;
    return res.status(200).json({
      text:finalText, model, methods:route.methods, reason:route.reason,
      ...(tracNhatEvidence || {}),
      interactiveMethods,
      interactionResults,
      interaction:interactionResults[0] || null
    });
  } catch {
    return res.status(502).json({error:'Không thể kết nối Gemini lúc này. Hãy kiểm tra mạng và thử lại.'});
  }
};