import { useEffect, useRef, useState } from 'react';
import { acceptAnswer, createAnswer, createOffer, createPeer } from '@/motion/directLink';
import { limit, snapshot } from '@/lib/backup';

type Phase = 'idle' | 'pending' | 'offer' | 'answer' | 'send' | 'receiving' | 'sent' | 'received' | 'error';

export default function DeviceTransfer({ en, receive }: { en: boolean; receive: (text: string) => void }) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const peer = useRef<RTCPeerConnection | null>(null);
  const channel = useRef<RTCDataChannel | null>(null);
  const deadline = useRef<number | undefined>(undefined);
  function cleanup() {
    clearTimeout(deadline.current);
    const old = peer.current;
    peer.current = null;
    channel.current = null;
    old?.close();
  }
  useEffect(() => cleanup, []);
  function end(result: Phase) {
    cleanup();
    setPhase(result);
    setInput('');
    setOutput('');
  }
  function connect(sending: boolean) {
    cleanup();
    const pc = createPeer();
    peer.current = pc;
    setPhase('pending');
    deadline.current = window.setTimeout(() => end('error'), 180000);
    const fail = () => {
      if (peer.current === pc) end('error');
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') fail();
    };
    function bind(link: RTCDataChannel) {
      if (link.label !== 'kidsedu-v1' || channel.current || !link.ordered || link.maxRetransmits !== null) {
        link.close();
        return;
      }
      channel.current = link;
      link.onerror = fail;
      link.onclose = fail;
      link.onopen = () => {
        if (peer.current === pc) setPhase(sending ? 'send' : 'receiving');
      };
      if (link.readyState === 'open') setPhase(sending ? 'send' : 'receiving');
      const chunks: Uint8Array[] = [];
      let size = 0;
      link.binaryType = 'arraybuffer';
      link.onmessage = ({ data }) => {
        if (peer.current !== pc) return;
        try {
          if (sending) {
            if (data === 'ok') end('sent');
            return;
          }
          if (data === 'done') {
            const bytes = new Uint8Array(size);
            let start = 0;
            for (const chunk of chunks) {
              bytes.set(chunk, start);
              start += chunk.length;
            }
            receive(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
            link.onmessage = null;
            link.onclose = null;
            pc.onconnectionstatechange = null;
            link.send('ok');
            clearTimeout(deadline.current);
            setPhase('received');
            setOutput('');
            setInput('');
            deadline.current = window.setTimeout(cleanup, 3000);
          } else {
            if (
              !(data instanceof ArrayBuffer) ||
              data.byteLength === 0 ||
              (size += data.byteLength) > limit ||
              chunks.length >= 1024
            )
              return fail();
            chunks.push(new Uint8Array(data));
          }
        } catch {
          fail();
        }
      };
    }
    if (sending) {
      void createOffer(pc, 'kidsedu-v1', true)
        .then(({ offer, channel }) => {
          if (peer.current !== pc) return;
          bind(channel);
          setOutput(offer);
          setPhase('offer');
        })
        .catch(fail);
    } else {
      pc.ondatachannel = (event) => bind(event.channel);
      void createAnswer(pc, input)
        .then((answer) => {
          if (peer.current !== pc) return;
          setOutput(answer);
          setInput('');
          setPhase('answer');
        })
        .catch(fail);
    }
  }
  function send() {
    const link = channel.current;
    if (!link || link.readyState !== 'open') return end('error');
    const bytes = new TextEncoder().encode(snapshot());
    let offset = 0;
    setPhase('pending');
    function pump() {
      if (!link || channel.current !== link) return;
      try {
        while (offset < bytes.length && link.bufferedAmount < 262144) {
          link.send(bytes.slice(offset, offset + 16384));
          offset += 16384;
        }
        if (offset >= bytes.length) {
          link.onbufferedamountlow = null;
          link.send('done');
        }
      } catch {
        end('error');
      }
    }
    link.bufferedAmountLowThreshold = 65536;
    link.onbufferedamountlow = pump;
    pump();
  }
  if (typeof RTCPeerConnection === 'undefined') return null;
  return (
    <details className="mt-4">
      <summary className="cursor-pointer py-2 font-bold">
        {en ? 'Sync over Wi-Fi' : 'Wi-Fi 기기 동기화'}
      </summary>
      <p className="mb-3 text-sm">
        {en
          ? 'On the same Wi-Fi, exchange the two codes privately. Send only to a trusted device. The receiver reviews the data before saving.'
          : '같은 Wi-Fi에서 두 기기의 보호자 설정을 열고 연결 정보를 서로 전달하세요. 믿을 수 있는 기기끼리만 연결하세요. 받는 쪽에서 확인 후 저장합니다.'}
      </p>
      <div className="flex flex-col gap-2">
        {phase === 'idle' && (
          <button
            className="trail-start"
            onClick={() => {
              try {
                connect(true);
              } catch {
                end('error');
              }
            }}
          >
            {en ? '1. Create offer' : '1. 보낼 기기에서 연결 정보 만들기'}
          </button>
        )}
        {output && (
          <label className="text-sm">
            {phase === 'offer'
              ? en
                ? 'Copy to receiver'
                : '받을 기기로 복사'
              : en
                ? 'Copy to sender'
                : '보낼 기기로 복사'}
            <textarea
              className="mt-1 h-20 w-full rounded-xl border p-2 text-xs"
              readOnly
              value={output}
              onFocus={(e) => e.target.select()}
            />
          </label>
        )}
        {(phase === 'idle' || phase === 'offer') && (
          <>
            <textarea
              className="h-20 w-full rounded-xl border p-2 text-sm"
              aria-label={en ? 'Connection code' : '연결 정보 입력'}
              placeholder={
                phase === 'idle'
                  ? en
                    ? 'Paste offer here'
                    : '받을 기기에 연결 정보 붙여넣기'
                  : en
                    ? 'Paste answer here'
                    : '받은 응답 붙여넣기'
              }
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={110000}
            />
            <button
              className="trail-pill"
              disabled={!input.trim()}
              onClick={() => {
                try {
                  if (phase === 'idle') connect(false);
                  else {
                    const current = peer.current!;
                    setOutput('');
                    setInput('');
                    setPhase('pending');
                    void acceptAnswer(current, input).catch(() => {
                      if (current === peer.current) end('error');
                    });
                  }
                } catch {
                  end('error');
                }
              }}
            >
              {phase === 'idle'
                ? en
                  ? '2. Create answer'
                  : '2. 받을 기기에서 응답 만들기'
                : en
                  ? '3. Connect'
                  : '3. 연결 완료'}
            </button>
          </>
        )}
        {phase === 'send' && (
          <button
            className="trail-start"
            onClick={() => {
              try {
                send();
              } catch {
                end('error');
              }
            }}
          >
            {en ? 'Send this profile' : '현재 아이 기록 보내기'}
          </button>
        )}
        <span role="status" className="text-sm">
          {phase === 'error'
            ? en
              ? 'Transfer failed. Try a backup file.'
              : '연결이나 전송에 실패했어요. 백업 파일로도 옮길 수 있어요.'
            : phase === 'sent'
              ? en
                ? 'Delivered for review.'
                : '전달했어요. 받을 기기에서 저장하세요.'
              : phase === 'received'
                ? en
                  ? 'Review below.'
                  : '아래에서 받은 기록을 확인하세요.'
                : phase === 'pending' || phase === 'receiving'
                  ? en
                    ? 'Waiting…'
                    : '기다리는 중…'
                  : ''}
        </span>
        {phase !== 'idle' && (
          <button className="trail-pill" onClick={() => end('idle')}>
            {en ? 'Close connection' : '연결 닫기'}
          </button>
        )}
      </div>
    </details>
  );
}
