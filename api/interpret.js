module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: 'Gemini chưa được cấu hình. Hãy thêm GEMINI_API_KEY vào Environment Variables của Vercel Preview.'
    });
  }

  const body = req.body || {};
  const question = typeof body.question === 'string' ? body.question.trim() : '';
  const methods = Array.isArray(body.methods) ? body.methods.slice(0, 5) : [];
  const rawContext = body.context && typeof body.context === 'object' ? body.context : {};
  const subject = rawContext.subject === 'other' ? 'other' : 'self';
  const rawProfile = rawContext.profile && typeof rawContext.profile === 'object' ? rawContext.profile : {};
  const profile = {
    birthDate: typeof rawProfile.birthDate === 'string' ? rawProfile.birthDate.slice(0, 20) : '',
    birthTime: typeof rawProfile.birthTime === 'string' ? rawProfile.birthTime.slice(0, 10) : '',
    birthPlace: typeof rawProfile.birthPlace === 'string' ? rawProfile.birthPlace.slice(0, 120) : '',
    name: typeof rawProfile.name === 'string' ? rawProfile.name.slice(0, 80) : ''
  };
  const rawCalendarProfile = subject === 'self' && rawContext.calendarProfile && typeof rawContext.calendarProfile === 'object'
    ? rawContext.calendarProfile : {};
  const calendarProfile = {
    gender: typeof rawCalendarProfile.gender === 'string' ? rawCalendarProfile.gender.slice(0, 20) : '',
    birthYear: Number.isInteger(rawCalendarProfile.birthYear) ? rawCalendarProfile.birthYear : null,
    zodiacYear: typeof rawCalendarProfile.zodiacYear === 'string' ? rawCalendarProfile.zodiacYear.slice(0, 40) : '',
    dayMaster: typeof rawCalendarProfile.dayMaster === 'string' ? rawCalendarProfile.dayMaster.slice(0, 40) : '',
    usefulElements: Array.isArray(rawCalendarProfile.usefulElements) ? rawCalendarProfile.usefulElements.filter(x => typeof x === 'string').slice(0, 5) : [],
    favorableElements: Array.isArray(rawCalendarProfile.favorableElements) ? rawCalendarProfile.favorableElements.filter(x => typeof x === 'string').slice(0, 5) : [],
    personalYear: Number.isInteger(rawCalendarProfile.personalYear) ? rawCalendarProfile.personalYear : null
  };
  const rawInteraction = rawContext.interaction && typeof rawContext.interaction === 'object' ? rawContext.interaction : null;
  const interaction = rawInteraction && typeof rawInteraction.result === 'string'
    ? { method: String(rawInteraction.method || '').slice(0, 40), result: rawInteraction.result.slice(0, 1200) }
    : null;
  const allowed = new Set([
    'Kinh Dịch', 'Trạch Nhật', 'Bát Tự', 'Tử Vi', 'Chiêm tinh phương Tây',
    'Tarot', 'Thần số học', 'Phong thủy', 'Lenormand'
  ]);
  const safeMethods = methods.filter((m) => typeof m === 'string' && allowed.has(m));

  if (!question || question.length > 2000) {
    return res.status(400).json({ error: 'Câu hỏi cần có nội dung và không vượt quá 2.000 ký tự.' });
  }

  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const prompt = [
    'Bạn là trợ lý giải thích các hệ thống biểu tượng và truyền thống huyền học theo hướng văn hóa, tham khảo và tự phản tỉnh.',
    'Không khẳng định bói toán là khoa học hoặc dự đoán chắc chắn tương lai.',
    'Không tự tạo lá số, vị trí hành tinh, can chi, quẻ, hào động hay lá bài. Chỉ diễn giải dữ liệu tương tác hoặc kết quả tính toán được cung cấp rõ ràng.',
    'Nếu thiếu dữ liệu để áp dụng một phương pháp, hãy nói rõ dữ liệu còn thiếu; không tự suy đoán.',
    'Không đưa lời khuyên quyết định thay người dùng về sức khỏe, pháp lý, tài chính, học tập hoặc an toàn. Với quyết định quan trọng, nhắc người dùng dựa trên dữ kiện thực tế.',
    'Trả lời bằng tiếng Việt, có tiêu đề ngắn, nêu cách hiểu, giới hạn và gợi ý câu hỏi phản tư.',
    'Các phương pháp được người dùng chọn: ' + (safeMethods.length ? safeMethods.join(', ') : 'Tự đề xuất phương pháp phù hợp'),
    'Nguồn dữ liệu: ' + (subject === 'other' ? 'Thông tin người khác chỉ dùng cho yêu cầu hiện tại; không giả định đây là hồ sơ của người hỏi.' : 'Hồ sơ cá nhân của người hỏi.'),
    'Dữ liệu sinh do người dùng cung cấp (có thể thiếu): ' + JSON.stringify(profile),
    'Dữ liệu hồ sơ đã được lịch cá nhân tính/ghi nhận (chỉ dùng khi phân tích chính chủ; không tự suy diễn thêm): ' + (subject === 'self' ? JSON.stringify(calendarProfile) : 'Không áp dụng cho phân tích người khác.'),
    'Nếu có dữ liệu hồ sơ lịch cá nhân, hãy dùng chúng làm bối cảnh thực tế thay vì tuyên bố hồ sơ trống. Các trường giờ sinh/nơi sinh trống vẫn phải được xem là chưa biết.',
    'Kết quả tương tác do ứng dụng tạo: ' + (interaction ? JSON.stringify(interaction) : 'Không có. Không tự bịa kết quả bốc bài hoặc gieo quẻ.'),
    'Câu hỏi: ' + question
  ].join('\n\n');

  try {
    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.5, maxOutputTokens: 1200 }
        })
      }
    );

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      // Log only upstream status and a bounded, redacted error message.
      // Never log the API key, prompt, profile, or request body.
      const googleError = data && data.error ? data.error : {};
      const safeMessage = typeof googleError.message === 'string'
        ? googleError.message.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]').slice(0, 500)
        : '';
      console.error('[Gemini API error]', JSON.stringify({
        httpStatus: response.status,
        googleStatus: typeof googleError.status === 'string' ? googleError.status.slice(0, 80) : '',
        message: safeMessage
      }));

      const status = response.status === 429 ? 429 : response.status === 403 ? 403 : 502;
      return res.status(status).json({
        error: response.status === 429
          ? 'Gemini đang hết hạn mức miễn phí hoặc bị giới hạn tốc độ. Hãy thử lại sau.'
          : response.status === 403
            ? 'Dự án Google hiện không được cấp quyền gọi API này ở Free Tier. Kiểm tra trạng thái Free Tier trong AI Studio; ứng dụng không tự nâng cấp hoặc chuyển sang trả phí.'
            : response.status === 404
              ? 'Không tìm thấy model Gemini được cấu hình. Cần kiểm tra tên model trong Vercel Preview.'
              : response.status === 400
                ? 'Gemini không chấp nhận yêu cầu. Cần kiểm tra cấu hình model hoặc định dạng yêu cầu.'
                : 'Gemini tạm thời không xử lý được yêu cầu. Vui lòng thử lại sau.'
      });
    }

    const text = (data.candidates?.[0]?.content?.parts || [])
      .map((part) => part.text || '')
      .join('\n')
      .trim();

    if (!text) return res.status(502).json({ error: 'Gemini không trả về nội dung. Hãy thử lại.' });
    return res.status(200).json({ text, model });
  } catch {
    return res.status(502).json({ error: 'Không thể kết nối Gemini lúc này. Hãy kiểm tra mạng và thử lại.' });
  }
};
