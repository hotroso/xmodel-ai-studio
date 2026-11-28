import React, { useEffect, useState } from 'react';
import { API_URL } from '../config';

interface TrackerBridgeProps {
    onTrackingIdFound: (id: string) => void;
}

const TrackerBridge: React.FC<TrackerBridgeProps> = ({ onTrackingIdFound }) => {
    const [userId, setUserId] = useState<string | null>(null);

    useEffect(() => {
        // Hàm xử lý khi nhận tin nhắn từ Iframe
        const handleMessage = (event: MessageEvent) => {
            // Kiểm tra xem tin nhắn có phải từ Host cá nhân không (Bảo mật)
            // Thay bằng domain thật của bạn
            // Check origin if matches the expected one.
            if (event.origin !== API_URL) return;

            if (event.data && event.data.type === 'TRACKING_ID') {
                console.log("Tìm thấy User ID vĩnh viễn:", event.data.id);
                setUserId(event.data.id);
                if (onTrackingIdFound) onTrackingIdFound(event.data.id);
                // Gửi ID này đi đếm...
            }
        };

        window.addEventListener("message", handleMessage);

        // Cleanup
        return () => window.removeEventListener("message", handleMessage);
    }, []);

    // Hàm gọi Iframe: "Ê, gửi ID cho tao"
    const pingTracker = (e: React.SyntheticEvent<HTMLIFrameElement>) => {
        // Gửi tin nhắn bất kỳ để kích hoạt tracker
        const iframe = e.target as HTMLIFrameElement;
        iframe.contentWindow?.postMessage("GET_ID", API_URL);
    };

    return (
        <iframe
            src={`${API_URL}/tracker.html`}
            style={{ display: 'none' }} // Ẩn hoàn toàn
            onLoad={pingTracker} // Load xong thì gọi lấy ID ngay
            title="tracker-bridge"
        />
    );
};

export default TrackerBridge;
