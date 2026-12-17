const express = require('express');
const cors = require('cors');
const fs = require('fs');
const { Zalo } = require('zca-js');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
let rules = JSON.parse(fs.readFileSync('./rules.json', 'utf8'));
let botStatus = 'Chưa đăng nhập Zalo';

app.get('/api/status', (req, res) => {
  res.json({ status: botStatus, totalRules: rules.length, rules });
});

app.post('/api/rules', (req, res) => {
  if (Array.isArray(req.body.rules)) {
    rules = req.body.rules;
    fs.writeFileSync('./rules.json', JSON.stringify(rules, null, 2));
    return res.json({ ok: true, message: 'Đã cập nhật lệnh mới cho Bot Zalo!' });
  }
  res.status(400).json({ ok: false, message: 'Dữ liệu không hợp lệ' });
});

async function startZaloBot() {
  try {
    const cookieStr = process.env.ZALO_COOKIE;
    const imei = process.env.ZALO_IMEI;
    const userAgent = process.env.ZALO_USER_AGENT || 'Mozilla/5.0';

    if (!cookieStr || !imei) {
      botStatus = 'Thiếu biến môi trường ZALO_COOKIE hoặc ZALO_IMEI';
      console.log(botStatus);
      return;
    }

    const zalo = new Zalo({ selfListen: false });
    const api = await zalo.login({
      cookie: JSON.parse(cookieStr),
      imei: imei,
      userAgent: userAgent
    });

    botStatus = 'Đã kết nối Zalo cá nhân thành công';
    console.log(botStatus);

    api.listener.on('message', (message) => {
      if (message.type !== 1 || !message.data || !message.data.content) return;
      const text = String(message.data.content).trim().toLowerCase();

      const matched = rules.find(r => text === r.cmd.toLowerCase() || text.includes(r.cmd.toLowerCase()));
      if (matched) {
        api.sendMessage(matched.reply, message.threadId, message.type).catch(console.error);
      }
    });

    api.listener.start();
  } catch (err) {
    botStatus = 'Lỗi đăng nhập Zalo: ' + err.message;
    console.error(botStatus);
  }
}

app.listen(PORT, () => {
  console.log(`Server Bot Zalo đang chạy tại cổng ${PORT}`);
  startZaloBot();
});
