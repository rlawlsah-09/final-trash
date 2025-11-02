// server.js (Node.js 환경에서 실행)
const express = require('express');
const dgram = require('dgram');
const cors = require('cors'); // CORS (교차 출처 리소스 공유) 처리 모듈

const app = express();
const PORT = 3001; // 백엔드 서버가 사용할 포트
const UDP_PORT = 5000; // Pico W에서 설정한 UDP 포트

// 📢 중요: React 앱이 다른 포트나 IP에서 실행될 경우 CORS 오류 방지를 위해 설정합니다.
// 개발 단계에서는 모든 출처를 허용하는 '*'로 설정합니다.
app.use(cors({ origin: '*' })); 

// HTTP GET 요청을 받아 UDP로 변환하여 Pico W로 전송하는 엔드포인트
// URL 형식: http://[서버IP]:3001/control?ip=[Pico W IP]&cmd=[0 or 1]
app.get('/control', (req, res) => {
    // 쿼리 파라미터에서 Pico W의 IP 주소와 명령(0 또는 1)을 가져옵니다.
    const { ip, cmd } = req.query;

    if (!ip || !cmd) {
        return res.status(400).send('IP 주소와 명령(cmd)을 제공해야 합니다.');
    }

    // UDP 메시지는 Buffer 형태로 전송해야 합니다.
    const message = Buffer.from(cmd.toString());
    
    // UDP 소켓 생성
    const client = dgram.createSocket('udp4');

    // UDP 패킷 전송
    client.send(message, UDP_PORT, ip, (err) => {
        if (err) {
            console.error(`❌ UDP 전송 오류 (${ip}:${UDP_PORT}):`, err);
            client.close();
            // 클라이언트에게 오류 메시지 전달
            return res.status(500).send('UDP 명령 전송 실패');
        } else {
            console.log(`✅ UDP 명령 전송 성공: ${cmd} -> ${ip}:${UDP_PORT}`);
            client.close();
            // 클라이언트(React 앱)에게 성공 응답 전달
            res.status(200).json({ status: 'success', message: 'UDP command sent successfully' });
        }
    });
});

// 서버 시작
app.listen(PORT, () => {
    console.log(`⚡ UDP Proxy Server is running on http://localhost:${PORT}`);
    console.log(`Pico W 제어 URL 예시: http://[서버 IP]:${PORT}/control?ip=192.168.1.5&cmd=1`);
});