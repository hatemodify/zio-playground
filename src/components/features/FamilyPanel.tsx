import { useState } from 'react';
import { useSettingsStore } from '@/stores/settings-store';
import { useGamificationStore } from '@/stores/gamification-store';
import { dueQuestions, useJourney } from '@/stores/journey-store';
import { localDate } from '@/lib/local-date';
import { addProfile, profileId, profileList, switchProfile } from '@/lib/profiles';
import { applySnapshot, limit, localIdentity, parseSnapshot, snapshot, type Backup } from '@/lib/backup';
import { GAME_CONFIGS } from '@/data/game-configs';
import DeviceTransfer from './DeviceTransfer';

function WeeklyReport({ en }: { en: boolean }) {
  const { days, misses: allQuestions } = useJourney();
  const misses = dueQuestions(allQuestions);
  const records = useGamificationStore((s) => s.gameRecords);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    const key = localDate(d);
    return {
      key,
      name: d.toLocaleDateString(en ? 'en' : 'ko', { weekday: 'short' }),
      traces: days[key]?.length ?? 0,
      games: records.filter((r) => localDate(new Date(r.completedAt)) === key).length,
    };
  });
  const max = Math.max(1, ...week.map((d) => d.traces + d.games));
  const traces = week.reduce((sum, d) => sum + d.traces, 0);
  const games = week.reduce((sum, d) => sum + d.games, 0);
  const practice = GAME_CONFIGS.map((game) => ({
    game,
    count: misses.filter((m) => m.gameId === game.id).length,
  }))
    .filter((m) => m.count)
    .sort((a, b) => b.count - a.count);
  return (
    <section className="rounded-3xl bg-white p-5 shadow-card">
      <h2 className="text-lg font-extrabold">{en ? 'Last seven days' : '최근 7일 학습 리포트'}</h2>
      <div className="mt-4 grid grid-cols-7 gap-1 text-center">
        {week.map((d) => (
          <div
            key={d.key}
            aria-label={
              en
                ? d.key + ' · ' + d.traces + ' traces, ' + d.games + ' games'
                : d.key + ' · 쓰기 ' + d.traces + '개, 게임 ' + d.games + '회'
            }
          >
            <div className="flex h-24 flex-col justify-end overflow-hidden rounded-xl bg-slate-50">
              <div className="bg-amber-300" style={{ height: (100 * d.games) / max + '%' }} />
              <div className="bg-teal-600" style={{ height: (100 * d.traces) / max + '%' }} />
            </div>
            <span className="text-xs">
              {d.name} · {d.games + d.traces}
            </span>
          </div>
        ))}
      </div>
      <p className="my-3 text-sm font-bold">
        <span className="text-teal-800">
          ● {en ? 'Writing' : '따라쓰기'} {traces}
        </span>{' '}
        ·{' '}
        <span className="text-amber-800">
          ● {en ? 'Games' : '게임 완료'} {games}
        </span>
      </p>
      <p className="text-xs text-slate-600">
        {en
          ? 'Writing counts distinct items per day from this update onward.'
          : '따라쓰기는 이번 업데이트 이후 하루에 같은 항목을 한 번만 셉니다.'}
      </p>
      <h3 className="mb-2 mt-4 font-bold">
        {en ? 'Questions to revisit' : '다시 풀 문제'} · {misses.length}
      </h3>
      {practice.map(({ game, count }) => (
        <div key={game.id} className="flex justify-between text-sm">
          <span>{game.name}</span>
          <strong>{count}</strong>
        </div>
      ))}
      {practice.length > 0 && (
        <p className="mt-2 text-sm">
          {en
            ? 'Try one together from Practice on the home page. Correct answers return after one day, then three days.'
            : '홈의 다시 풀기에서 한 문제씩 함께 풀어 보세요. 맞힌 문제는 하루 뒤, 다시 맞히면 사흘 뒤에 복습해요.'}
        </p>
      )}
    </section>
  );
}

export default function FamilyPanel() {
  const language = useSettingsStore((s) => s.language);
  const en = language === 'en';
  const [name, setName] = useState('');
  const [error, setError] = useState(false);
  const [pending, setPending] = useState<Backup>();
  const [matched, setMatched] = useState(false);
  const profiles = profileList();
  function attempt(action: () => void) {
    setError(false);
    try {
      action();
    } catch {
      setError(true);
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([snapshot()], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kidsedu-' + localDate() + '.json';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  function preview(text: string) {
    setError(false);
    setPending(undefined);
    const data = parseSnapshot(text);
    setMatched(data.identity === localIdentity());
    setPending(data);
  }
  function restore(replace: boolean) {
    if (!pending) return;
    if (
      replace &&
      !confirm(
        en
          ? 'Replace this child’s records with the received copy? This cannot be undone.'
          : '현재 아이의 학습 기록과 설정을 받은 내용으로 교체할까요? 되돌릴 수 없습니다.',
      )
    )
      return;
    attempt(() => applySnapshot(pending, replace));
  }
  return (
    <>
      <section className="journey rounded-3xl bg-white p-5 shadow-card">
        <h2 className="text-lg font-extrabold">{en ? 'Child profiles' : '아이 프로필'}</h2>
        <div className="my-3 flex flex-wrap gap-2">
          {profiles.map((p, i) => (
            <button
              key={p.id}
              className="trail-pill"
              data-i18n-ignore
              aria-pressed={p.id === profileId}
              disabled={p.id === profileId}
              onClick={() => attempt(() => switchProfile(p.id))}
            >
              {p.name || (en ? 'Child ' : '아이 ') + (i + 1)}
              {p.id === profileId ? ' ✓' : ''}
            </button>
          ))}
        </div>
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            attempt(() =>
              addProfile({
                progress: { nickname: name.trim(), items: {} },
                settings: { language, onboarded: true },
              }),
            );
          }}
        >
          <input
            aria-label={en ? 'New child name' : '새 아이 이름'}
            placeholder={en ? 'New child name' : '새 아이 이름'}
            className="min-w-0 flex-1 rounded-xl border px-3"
            maxLength={10}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="trail-start" disabled={!name.trim()}>
            {en ? 'Add and switch' : '추가하고 전환'}
          </button>
        </form>
      </section>
      <WeeklyReport en={en} />
      <section className="journey rounded-3xl bg-white p-5 shadow-card">
        <h2 className="text-lg font-extrabold">{en ? 'Backup & transfer' : '백업과 동기화'}</h2>
        <p className="my-3 text-sm">
          {en
            ? 'Includes this child’s name, progress, rewards, practice, preferences and playground. Gallery pictures and current rounds stay on this device. Keep the file private.'
            : '현재 아이의 이름, 진도, 보상, 오답, 설정과 상상 마을이 포함됩니다. 작품함 그림과 진행 중인 게임은 전송되지 않습니다. 백업 파일은 보호자가 보관하세요.'}
        </p>
        <div className="flex flex-wrap gap-3">
          <button className="trail-start" onClick={() => attempt(download)}>
            {en ? 'Download backup' : '백업 파일 저장'}
          </button>
          <label className="trail-pill relative cursor-pointer focus-within:ring-2">
            {en ? 'Open backup' : '백업 불러오기'}
            <input
              type="file"
              className="sr-only"
              accept=".json,application/json"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                setPending(undefined);
                if (file.size > limit) return setError(true);
                try {
                  preview(await file.text());
                } catch {
                  setError(true);
                }
              }}
            />
          </label>
        </div>
        <DeviceTransfer en={en} receive={preview} />
        {pending && (
          <div className="mt-4 rounded-2xl bg-teal-50 p-4" data-testid="backup-preview">
            <h3 className="font-bold" data-i18n-ignore>
              {pending.progress.nickname} · {new Date(pending.savedAt).toLocaleString()}
            </h3>
            <p className="my-3 text-sm">
              {en ? 'Lessons' : '학습 완료'}{' '}
              {Object.values(pending.progress.items).filter((i) => i.completed).length} ·{' '}
              {en ? 'Games' : '게임'} {pending.gamification.gameRecords.length} · ★{' '}
              {pending.gamification.totalStars}
            </p>
            <div className="flex flex-wrap gap-2">
              <button className="trail-start" onClick={() => restore(false)}>
                {en ? 'Save as new child' : '새 프로필로 저장'}
              </button>
              {matched && (
                <button className="trail-pill" onClick={() => restore(true)}>
                  {en ? 'Replace current records' : '현재 기록 교체'}
                </button>
              )}
              <button className="trail-pill" onClick={() => setPending(undefined)}>
                {en ? 'Cancel' : '취소'}
              </button>
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-3 text-red-700">
            {en
              ? 'Check backup format and free storage. Maximum 8 MB.'
              : '백업 형식과 기기 저장 공간을 확인하세요. 파일은 8MB까지 지원합니다.'}
          </p>
        )}
      </section>
    </>
  );
}
