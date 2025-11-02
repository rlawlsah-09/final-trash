import React, { useState, useRef, useEffect } from 'react';

// ------------------------------------------------------------------
// 📢 중요: Node.js 서버 주소 설정
// Node.js 서버가 로컬에서 포트 3001로 실행된다고 가정합니다.
// ------------------------------------------------------------------
const BACKEND_SERVER_URL = 'http://localhost:3001'; 
// ------------------------------------------------------------------
// ⭐ 수정된 부분: Pico W IP 주소를 172.20.10.2로 고정합니다.
const FIXED_PICO_IP = '172.20.10.2';
// ------------------------------------------------------------------


// 임시 Gemini API 호출 함수 (실제로는 services/geminiService.ts 사용)
interface TrashAnalysisResult {
    category: '일반 쓰레기' | '재활용';
    object: string;
    reason: string;
}

const analyzeTrash = async (base64ImageData: string): Promise<TrashAnalysisResult> => {
    // 시뮬레이션: 실제로는 Gemini API 호출
    await new Promise(resolve => setTimeout(resolve, 2000));
    const categories: ('일반 쓰레기' | '재활용')[] = ['일반 쓰레기', '재활용'];
    const category = categories[Math.floor(Math.random() * categories.length)];
    return {
        category,
        object: category === '재활용' ? '플라스틱 병' : '음식물 쓰레기',
        reason: category === '재활용' ? '깨끗하게 헹궈서 라벨을 제거한 후 플라스틱으로 배출해야 합니다.' : '음식물은 일반 쓰레기로 배출해야 합니다.'
    };
};

// --- 아이콘 컴포넌트들 --- (변동 없음)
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

const App: React.FC = () => {
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [result, setResult] = useState<TrashAnalysisResult | null>(null);
    const [error, setError] = useState<string>('');
    const [trashCounts, setTrashCounts] = useState({ general: 0, recyclable: 0 });
    // ⭐ 수정된 부분: IP 주소를 상수로 고정하고, connectionStatus를 'connected'로 초기화
    const picoIp = FIXED_PICO_IP;
    const [connectionStatus, setConnectionStatus] = useState<'disconnected' | 'connected'>('connected'); 
    const videoRef = useRef<HTMLVideoElement>(null);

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
                // 💡 디버깅 메시지: 웹 브라우저 콘솔에만 출력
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

    // ⭐ IP 저장 로직 제거 (IP가 고정되었으므로 필요 없음)
    // const handleIpSave = () => { ... } 
    
    const sendUdpCommand = async (command: '0' | '1') => {
        // IP 주소 설정 확인 로직 제거 (상수로 고정됨)

        try {
            // 💡 수정된 부분: 백엔드 서버의 /control 엔드포인트로 HTTP 요청을 보냄
            const url = `${BACKEND_SERVER_URL}/control?ip=${picoIp}&cmd=${command}`;
            
            const response = await fetch(url, { 
                method: 'GET',
            });
            
            if (!response.ok) {
                throw new Error(`HTTP 오류! 상태 코드: ${response.status}`);
            }
            
            // 💡 디버깅 메시지 제거: 웹 브라우저 콘솔에만 출력
            // console.log(`HTTP 요청을 통해 UDP 명령 전송됨: ${command} (중계 서버 사용)`); 

        } catch (e) {
            // 💡 디버깅 메시지: 웹 브라우저 콘솔에만 출력
            console.error("명령 전송 오류:", e); 
            setError('명령 중계 서버로의 전송에 실패했습니다. 백엔드 서버(Node.js)의 상태를 확인하세요.');
        }
    };

    const handleCaptureAndAnalyze = async () => {
        if (!videoRef.current) {
            setError("웹캠이 준비되지 않았습니다.");
            return;
        }

        // connectionStatus 확인 로직 제거 (고정 연결이므로 버튼의 disabled 상태만으로 충분)
        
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
            const analysisResult = await analyzeTrash(base64ImageData);
            setResult(analysisResult);

            if (analysisResult.category === '일반 쓰레기') {
                setTrashCounts(prev => ({ ...prev, general: prev.general + 1 }));
                // connectionStatus가 'connected'로 고정되었으므로 별도의 확인 없이 명령 전송 시도
                await sendUdpCommand('0');
            } else if (analysisResult.category === '재활용') {
                setTrashCounts(prev => ({ ...prev, recyclable: prev.recyclable + 1 }));
                // connectionStatus가 'connected'로 고정되었으므로 별도의 확인 없이 명령 전송 시도
                await sendUdpCommand('1');
            }
        } catch (e) {
            // 💡 디버깅 메시지: 웹 브라우저 콘솔에만 출력
            console.error(e); 
            setError("분석 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
        } finally {
            setIsLoading(false);
        }
    };
    
    const getStatusInfo = () => {
        // ⭐ 수정된 부분: IP가 고정되었으므로 상태 정보도 고정
        return { text: `연결됨 (UDP - ${FIXED_PICO_IP}:5000)`, color: 'text-green-500' };
    };
    
    return (
        <div className="flex flex-col items-center min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-800 dark:text-gray-200 p-4 transition-colors duration-300">
            <header className="w-full max-w-4xl text-center my-8">
                <h1 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white">Gemini 무선 쓰레기 분류 시스템</h1>
                <p className="mt-2 text-lg text-gray-600 dark:text-gray-400">실시간 웹캠으로 쓰레기를 분류하고 UDP로 빠르게 제어하세요.</p>
            </header>

            <main className="w-full max-w-4xl flex-grow grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="flex flex-col gap-8">
                    {/* ⭐ IP 설정 UI 제거 및 상태 정보만 표시 */}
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
                            disabled={isLoading} // IP가 고정되었으므로 connectionStatus 확인 제거
                            className="w-full flex items-center justify-center gap-3 bg-green-600 text-white font-bold py-4 px-6 rounded-lg shadow-md hover:bg-green-700 focus:outline-none focus:ring-4 focus:ring-green-300 dark:focus:ring-green-800 transition-all duration-300 transform hover:scale-105 disabled:bg-gray-400 disabled:cursor-not-allowed"
                        >
                            <CameraIcon className="w-6 h-6" />
                            <span>{isLoading ? '분석 중...' : '캡처 및 분석'}</span>
                        </button>
                    </div>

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