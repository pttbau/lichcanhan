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
    'Không tự tạo lá số, vị trí hành tinh, can chi, quẻ, hào động hay lá bài nếu người dùng chưa cung cấp kết quả tính toán/rút bài.',
    'Nếu thiếu dữ liệu để áp dụng một phương pháp, hãy nói rõ dữ liệu còn thiếu; không tự suy đoán.',
    'Không đưa lời khuyên quyết định thay người dùng về sức khỏe, pháp lý, tài chính, học tập hoặc an toàn. Với quyết định quan trọng, nhắc người dùng dựa trên dữ kiện thực tế.',
    'Trả lời bằng tiếng Việt, có tiêu đề ngắn, nêu cách hiểu, giới hạn và gợi ý câu hỏi phản tư.',
    'Các phương pháp được người dùng chọn: ' + (safeMethods.length ? safeMethods.join(', ') : 'Tự đề xuất phương pháp phù hợp'),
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
      const status = response.status === 429 ? 429 : response.status === 403 ? 403 : 502;
      return res.status(status).json({
        error: response.status === 429
          ? 'Gemini đang hết hạn mức miễn phí hoặc bị giới hạn tốc độ. Hãy thử lại sau.'
          : response.status === 403
            ? 'Dự án Google hiện không được cấp quyền gọi API này ở Free Tier. Kiểm tra trạng thái Free Tier trong AI Studio; ứng dụng không tự nâng cấp hoặc chuyển sang trả phí.'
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
