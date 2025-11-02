import React, { useState, useRef, useEffect } from 'react';

// ------------------------------------------------------------------
// 📢 중요: 환경 변수 설정
// .env 파일에 REACT_APP_GEMINI_API_KEY=YOUR_API_KEY를 설정해야 합니다.
// ------------------------------------------------------------------
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

// ------------------------------------------------------------------
// 📢 Node.js 서버 주소 및 Pico W IP 설정 (변경 없음)
// ------------------------------------------------------------------
const BACKEND_SERVER_URL = 'http://localhost:3001'; 
const FIXED_PICO_IP = '172.20.10.2';
// ------------------------------------------------------------------

// Gemini API 응답 타입 정의
interface TrashAnalysisResult {
    category: '일반 쓰레기' | '재활용';
    object: string;
    reason: string;
}

// ------------------------------------------------------------------
// ⭐ 핵심 수정: Gemini API 호출 로직 구현
// ------------------------------------------------------------------
const analyzeTrash = async (base64ImageData: string): Promise<TrashAnalysisResult> => {
    if (!GEMINI_API_KEY) {
        throw new Error("Gemini API Key가 설정되지 않았습니다. .env 파일을 확인하세요.");
    }
    
    // 1. 분석 요청 프롬프트 (정확도를 높이기 위한 상세 프롬프트)
    const prompt = `
        당신은 한국의 쓰레기 분류 전문가입니다. 입력된 base64 이미지 데이터를 분석하여 한국의 폐기물관리법에 따라 분류를 수행하세요.

        ### 1. 최종 분류 및 제약 조건
        1.  **최종 분류 카테고리**는 다음 두 가지 중 하나만 사용해야 합니다: **'일반 쓰레기'** 또는 **'재활용'**. 절대 다른 카테고리는 사용하지 마세요.
        2.  **오염된 물체:** 재활용 가능 재질이라도 음식물, 기름 등 이물질이 심하게 묻어 있어 세척이 불가능하다면 무조건 **'일반 쓰레기'**로 분류하세요.
        3.  **복합 재질:** 두 가지 이상 재질이 분리되지 않는 물체(예: 칫솔, 장난감)는 **'일반 쓰레기'**로 분류하세요.

        ### 2. 출력 형식 (JSON Only)
        분석 결과를 다음 JSON 형식으로만 반환하세요. 어떠한 추가적인 설명도 포함하지 마세요.

        \`\`\`json
        {
          "category": "분류 결과 (일반 쓰레기 또는 재활용)",
          "object": "이미지에서 식별된 물체의 구체적인 이름",
          "reason": "해당 분류를 결정한 근거와 한국 규정에 따른 정확한 배출 방법"
        }
        \`\`\`

        ### 3. 분석 요청
        분석을 시작하세요.
    `;

    try {
        // ⭐ 실제 Gemini API 호출 (gemini-2.5-flash 모델 사용)
        const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;
        
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json' 
            },
            body: JSON.stringify({
                contents: [
                    {
                        parts: [
                            { text: prompt },
                            { inlineData: { mimeType: 'image/jpeg', data: base64ImageData } }
                        ]
                    }
                ]
            })
        });
        
        if (!response.ok) {
             const errorData = await response.json();
             console.error("API Error Response:", errorData);
             throw new Error(`Gemini API 호출 실패: ${response.status} - ${errorData.error.message || '알 수 없는 오류'}`);
        }

        const data = await response.json();

        // 2. 응답에서 JSON 문자열 추출 및 파싱
        const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!responseText) {
             throw new Error("Gemini로부터 유효한 응답 텍스트를 받지 못했습니다.");
        }

        // 정규식을 사용하여 응답 텍스트에서 JSON 블록만 추출
        const jsonStringMatch = responseText.match(/\{[\s\S]*\}/);
        
        if (!jsonStringMatch) {
            throw new Error(`Gemini 응답에서 유효한 JSON 형식을 찾을 수 없습니다. 응답 내용: ${responseText.substring(0, 100)}...`);
        }
        
        const jsonString = jsonStringMatch[0];
        
        // JSON 문자열을 타입에 맞게 파싱
        const analysisResult = JSON.parse(jsonString) as TrashAnalysisResult;

        // 최종 카테고리 검증 (안전 장치)
        if (analysisResult.category !== '재활용' && analysisResult.category !== '일반 쓰레기') {
             throw new Error(`Gemini가 지정되지 않은 카테고리를 반환했습니다: ${analysisResult.category}`);
        }
        
        return analysisResult;

    } catch (error) {
        console.error("Gemini 분석 오류:", error);
        throw error; // 상위 호출자로 오류를 다시 던집니다.
    }
};

// --- 아이콘 컴포넌트들 (변동 없음) ---
const CameraIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
    <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
        <circle cx="12" cy="13" r="3" />
    </svg>
);

const SpinnerIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
    <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
);

const WifiIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
    <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" x2="12.01" y1="20" y2="20"/>
    </svg>
);

const Trash2Icon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
    <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><line x1="10" x2="10" y1="11" y2="17" /><line x1="14" x2="14" y1="11" y2="17" />
    </svg>
);

const RecycleIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
    <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 19H4.5a1.5 1.5 0 0 1 0-3H7" /><path d="M11 19h8.5a1.5 1.5 0 0 0 0-3H11" /><path d="M11 16H7" /><path d="m14 13 3 3 3-3" /><path d="M10.5 13H4.5a1.5 1.5 0 0 1 0-3h6" /><path d="m14 7 3-3 3 3" /><path d="M17 10V4" /><path d="M17 13v6" />
    </svg>
);

// --- 메인 앱 컴포넌트 (변경 없음) ---
const App: React.FC = () => {
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [result, setResult] = useState<TrashAnalysisResult | null>(null);
    const [error, setError] = useState<string>('');
    const [trashCounts, setTrashCounts] = useState({ general: 0, recyclable: 0 });
    
    const picoIp = FIXED_PICO_IP;
    const [connectionStatus, setConnectionStatus] = useState<'disconnected' | 'connected'>('connected'); 
    const videoRef = useRef<HTMLVideoElement>(null);

    // 1. 웹캠 스트림 시작 (useEffect)
    useEffect(() => {
        let stream: MediaStream | null = null;
        const startCamera = async () => {
            try {
                const mediaStream = await navigator.mediaDevices.getUserMedia({ 
                    video: { facingMode: 'environment' } 
                });
                stream = mediaStream;
                if (videoRef.current) {
                    videoRef.current.srcObject = mediaStream;
                }
            } catch (err) {
                console.error("카메라 접근 오류:", err); 
                setError("카메라에 접근할 수 없습니다. 권한을 확인해주세요.");
            }
        };

        startCamera();

        return () => {
            if (stream) {
                stream.getTracks().forEach(track => track.stop());
            }
        };
    }, []);

    // 2. Node.js 서버를 통해 Pico W에 UDP 명령 전송
    const sendUdpCommand = async (command: '0' | '1') => {
        try {
            const url = `${BACKEND_SERVER_URL}/control?ip=${picoIp}&cmd=${command}`;
            
            const response = await fetch(url, { 
                method: 'GET',
            });
            
            if (!response.ok) {
                throw new Error(`HTTP 오류! 상태 코드: ${response.status}`);
            }
        } catch (e) {
            console.error("명령 전송 오류:", e); 
            setError('명령 중계 서버로의 전송에 실패했습니다. 백엔드 서버(Node.js)의 상태를 확인하세요.');
        }
    };

    // 3. 캡처 및 분석 처리
    const handleCaptureAndAnalyze = async () => {
        if (!videoRef.current) {
            setError("웹캠이 준비되지 않았습니다.");
            return;
        }
        
        setIsLoading(true);
        setResult(null);
        setError('');

        const video = videoRef.current;
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const context = canvas.getContext('2d');

        if (!context) {
            setError("이미지를 캡처할 수 없습니다.");
            setIsLoading(false);
            return;
        }

        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageDataUrl = canvas.toDataURL('image/jpeg');
        const base64ImageData = imageDataUrl.split(',')[1];
        
        try {
            // ⭐ Gemini API 호출 함수 실행
            const analysisResult = await analyzeTrash(base64ImageData);
            setResult(analysisResult);

            // 분석 결과에 따라 UDP 명령 전송 및 카운트 업데이트
            if (analysisResult.category === '일반 쓰레기') {
                setTrashCounts(prev => ({ ...prev, general: prev.general + 1 }));
                await sendUdpCommand('0'); // 일반 쓰레기 명령
            } else if (analysisResult.category === '재활용') {
                setTrashCounts(prev => ({ ...prev, recyclable: prev.recyclable + 1 }));
                await sendUdpCommand('1'); // 재활용 명령
            }
        } catch (e) {
            console.error(e); 
            setError(`분석 중 오류 발생:\n${e instanceof Error ? e.message : "잠시 후 다시 시도해주세요."}`);
        } finally {
            setIsLoading(false);
        }
    };
    
    // 4. 상태 정보 표시
    const getStatusInfo = () => {
        return { text: `연결됨 (UDP - ${FIXED_PICO_IP}:5000)`, color: 'text-green-500' };
    };
    
    // 5. 렌더링
    return (
        <div className="flex flex-col items-center min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-800 dark:text-gray-200 p-4 transition-colors duration-300">
            <header className="w-full max-w-4xl text-center my-8">
                <h1 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white">Gemini 무선 쓰레기 분류 시스템</h1>
                <p className="mt-2 text-lg text-gray-600 dark:text-gray-400">실시간 웹캠으로 쓰레기를 분류하고 UDP로 빠르게 제어하세요.</p>
            </header>

            <main className="w-full max-w-4xl flex-grow grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="flex flex-col gap-8">
                    {/* 네트워크 상태 섹션 */}
                    <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6">
                        <h2 className="text-xl font-bold mb-4 text-gray-900 dark:text-white">네트워크 연결 상태</h2>
                        <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2">
                                <WifiIcon className={`w-6 h-6 ${getStatusInfo().color}`} />
                                <p className={`mt-0 font-semibold text-lg ${getStatusInfo().color}`}>
                                    {getStatusInfo().text}
                                </p>
                            </div>
                        </div>
                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                            Pico W IP 주소는 **{FIXED_PICO_IP}**로 고정되어 있습니다.
                        </p>
                    </div>

                    {/* 쓰레기 기록 섹션 */}
                    <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6">
                        <h2 className="text-xl font-bold mb-4 text-gray-900 dark:text-white">쓰레기 기록</h2>
                        <div className="space-y-4">
                            <div className="flex items-center justify-between p-4 bg-gray-100 dark:bg-gray-700 rounded-lg">
                                <div className="flex items-center gap-3">
                                    <Trash2Icon className="w-6 h-6 text-gray-600 dark:text-gray-300"/>
                                    <span className="text-lg font-medium">일반 쓰레기</span>
                                </div>
                                <span className="text-2xl font-bold text-gray-900 dark:text-white">{trashCounts.general}</span>
                            </div>
                            <div className="flex items-center justify-between p-4 bg-gray-100 dark:bg-gray-700 rounded-lg">
                                <div className="flex items-center gap-3">
                                    <RecycleIcon className="w-6 h-6 text-green-500"/>
                                    <span className="text-lg font-medium">재활용</span>
                                </div>
                                <span className="text-2xl font-bold text-gray-900 dark:text-white">{trashCounts.recyclable}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col gap-8">
                    {/* 웹캠 및 캡처 버튼 섹션 */}
                    <div className="w-full bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 flex flex-col gap-4">
                        <div className="w-full aspect-video bg-gray-200 dark:bg-gray-700 rounded-lg overflow-hidden relative flex items-center justify-center">
                            <video 
                                ref={videoRef} 
                                autoPlay 
                                playsInline 
                                muted 
                                className="w-full h-full object-cover"
                            />
                            {!videoRef.current?.srcObject && <p className="text-gray-500 dark:text-gray-400 absolute">카메라를 시작하는 중...</p>}
                        </div>
                        <button
                            onClick={handleCaptureAndAnalyze}
                            disabled={isLoading}
                            className="w-full flex items-center justify-center gap-3 bg-green-600 text-white font-bold py-4 px-6 rounded-lg shadow-md hover:bg-green-700 focus:outline-none focus:ring-4 focus:ring-green-300 dark:focus:ring-green-800 transition-all duration-300 transform hover:scale-105 disabled:bg-gray-400 disabled:cursor-not-allowed"
                        >
                            <CameraIcon className="w-6 h-6" />
                            <span>{isLoading ? '분석 중...' : '캡처 및 분석'}</span>
                        </button>
                    </div>

                    {/* 분석 결과 섹션 */}
                    <div className="w-full bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 min-h-[200px] flex items-center justify-center">
                        {isLoading ? (
                            <div className="flex flex-col items-center gap-4 text-gray-500 dark:text-gray-400">
                                <SpinnerIcon className="w-10 h-10 animate-spin" />
                                <span className="text-lg">분석 중입니다...</span>
                            </div>
                        ) : error ? (
                            <div className="text-center text-red-500 whitespace-pre-wrap">
                                <h3 className="font-bold text-lg">오류 발생</h3>
                                <p>{error}</p>
                            </div>
                        ) : result ? (
                            <div className="text-left w-full space-y-2">
                                <h3 className="text-xl font-bold mb-2 text-gray-900 dark:text-white">
                                    분류: <span className={result.category === '재활용' ? 'text-green-500' : 'text-gray-500'}>{result.category}</span>
                                </h3>
                                <p className="my-1"><span className="font-semibold">물체:</span> {result.object}</p>
                                <p className="my-1"><span className="font-semibold">배출 방법:</span> {result.reason}</p>
                                <p className="mt-4 text-sm text-blue-500">
                                    ⚡ UDP 명령 전송됨: {result.category === '재활용' ? '1' : '0'}
                                </p>
                            </div>
                        ) : (
                            <p className="text-gray-500 dark:text-gray-400 text-center">웹캠을 준비하고 '캡처 및 분석' 버튼을 누르세요.</p>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
};

export default App;
