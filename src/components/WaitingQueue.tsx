import { Clock, AlertTriangle, User, Heart, X, DoorOpen } from "lucide-react";
import { useGameStore } from "@/store/gameStore";
import { BREEDS } from "@/data/gameData";
import { SEVERITY_NAMES, SEVERITY_COLORS, SEVERITY_BORDER, DISEASE_NAMES, ELEMENT_EMOJI, EMOTION_LEVELS, STABILIZATION_DATA, ELEMENT_NAMES } from "@/data/gameData";

export function WaitingQueue() {
  const queue = useGameStore(s => s.waitingQueue);
  const selectedId = useGameStore(s => s.selectedBeastId);
  const selectBeast = useGameStore(s => s.selectBeast);
  const dismissBeast = useGameStore(s => s.dismissBeast);
  const queueMood = useGameStore(s => s.queueMood);
  const stabilization = useGameStore(s => s.stabilization);
  const startPatrol = useGameStore(s => s.startPatrol);
  const ringCalmingBell = useGameStore(s => s.ringCalmingBell);
  const toggleIsolation = useGameStore(s => s.toggleIsolation);

  const moodInfo = EMOTION_LEVELS[queueMood.overallLevel] || EMOTION_LEVELS.calm;
  const isUnrest = queueMood.unrestIndex >= 50;
  const patrolActive = stabilization.patrol.active;
  const patrolCooldown = stabilization.patrol.cooldownRemaining > 0;
  const bellCooldown = stabilization.calmingBell.cooldownRemaining > 0;

  return (
    <div className="card p-4 h-full flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-display text-lg text-clinic-deep flex items-center gap-2">
          <span>📋</span> 候诊队列
          <span className="ml-auto text-sm bg-clinic-jade/15 text-clinic-jade px-2 py-0.5 rounded-full font-medium">
            {queue.length} 位
          </span>
        </h2>
      </div>

      <div className={`mb-3 p-3 rounded-xl border-2 ${moodInfo.bg} ${isUnrest ? "border-clinic-crisis/50 animate-pulse-subtle" : "border-clinic-border/50"}`}>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="text-2xl">{moodInfo.emoji}</span>
            <div>
              <div className={`font-semibold ${moodInfo.color}`}>
                队列氛围：{moodInfo.name}
              </div>
              <div className="text-xs text-gray-500">
                躁动指数 {queueMood.unrestIndex}%
              </div>
            </div>
          </div>
          {isUnrest && (
            <div className="text-xs bg-clinic-crisis/20 text-clinic-crisis px-2 py-1 rounded-full font-semibold animate-pulse">
              ⚠️ 集体躁动
            </div>
          )}
        </div>
        <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              queueMood.unrestIndex < 30 ? "bg-clinic-jade" :
              queueMood.unrestIndex < 60 ? "bg-clinic-amber" : "bg-clinic-crisis"
            }`}
            style={{ width: `${queueMood.unrestIndex}%` }}
          />
        </div>
        {Object.keys(queueMood.elementGroups).length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {Object.entries(queueMood.elementGroups).map(([elem, count]) => (
              <span key={elem} className="text-xs bg-white/60 px-1.5 py-0.5 rounded-md">
                {ELEMENT_EMOJI[elem]} {ELEMENT_NAMES[elem]} ×{count}
                {count >= 2 && <span className="text-clinic-amber ml-1">⚡共鸣</span>}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2 mb-3">
        <button
          onClick={startPatrol}
          disabled={patrolActive || patrolCooldown}
          className={`flex flex-col items-center gap-1 p-2 rounded-xl border-2 transition-all ${
            patrolActive
              ? "bg-clinic-jade/20 border-clinic-jade/50 text-clinic-deep"
              : patrolCooldown
              ? "bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed"
              : "bg-white border-clinic-border/50 hover:border-clinic-jade/50 hover:bg-clinic-jade/5 text-clinic-deep"
          }`}
          title={STABILIZATION_DATA.patrol.description}
        >
          <span className="text-xl">{patrolActive ? "🚶‍♂️" : "🚶"}</span>
          <span className="text-xs font-semibold">巡查</span>
          {patrolActive && (
            <span className="text-[10px] text-clinic-jade">
              剩{stabilization.patrol.remaining}h
            </span>
          )}
          {patrolCooldown && !patrolActive && (
            <span className="text-[10px] text-gray-400">
              冷却{stabilization.patrol.cooldownRemaining}h
            </span>
          )}
          {!patrolActive && !patrolCooldown && (
            <span className="text-[10px] text-gray-500">免费</span>
          )}
        </button>

        <button
          onClick={ringCalmingBell}
          disabled={bellCooldown}
          className={`flex flex-col items-center gap-1 p-2 rounded-xl border-2 transition-all ${
            bellCooldown
              ? "bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed"
              : "bg-white border-clinic-border/50 hover:border-clinic-amber/50 hover:bg-clinic-amber/5 text-clinic-deep"
          }`}
          title={STABILIZATION_DATA.calming_bell.description}
        >
          <span className="text-xl">🔔</span>
          <span className="text-xs font-semibold">安抚铃</span>
          {bellCooldown ? (
            <span className="text-[10px] text-gray-400">
              冷却{stabilization.calmingBell.cooldownRemaining}h
            </span>
          ) : (
            <span className="text-[10px] text-gray-500">
              {STABILIZATION_DATA.calming_bell.cost}金
            </span>
          )}
        </button>

        <div
          className="flex flex-col items-center gap-1 p-2 rounded-xl border-2 bg-white border-clinic-border/50"
          title={STABILIZATION_DATA.isolation.description}
        >
          <span className="text-xl">🚪</span>
          <span className="text-xs font-semibold text-clinic-deep">隔离</span>
          <span className="text-[10px] text-gray-500">
            {stabilization.isolationSlots.length}/{stabilization.maxIsolationSlots}
          </span>
        </div>
      </div>

      <div className="space-y-2 overflow-y-auto flex-1 pr-1">
        {queue.length === 0 && (
          <div className="text-center py-12 text-gray-400">
            <div className="text-4xl mb-2">🪴</div>
            <p className="text-sm">暂无候诊灵兽</p>
            <p className="text-xs mt-1 opacity-75">营业时段会有客人上门…</p>
          </div>
        )}
        {queue.map(beast => {
          const breed = BREEDS.find(b => b.id === beast.breedId);
          const isSelected = selectedId === beast.id;
          const critical = beast.severity === "critical";
          const waitRatio = Math.min(1, beast.waitHours / 14);
          const emotionInfo = EMOTION_LEVELS[beast.emotion?.level || "calm"] || EMOTION_LEVELS.calm;
          const emotionValue = beast.emotion?.value || 0;
          const isIsolated = beast.isolated;

          const sameElementCount = queue.filter(b =>
            b.id !== beast.id && !b.isolated &&
            BREEDS.find(br => br.id === b.breedId)?.element === breed?.element
          ).length;
          const hasResonance = sameElementCount >= 1 && !isIsolated;

          return (
            <div
              key={beast.id}
              onClick={() => selectBeast(isSelected ? null : beast.id)}
              className={`relative rounded-xl border-2 p-3 cursor-pointer transition-all duration-200 backdrop-blur ${
                isIsolated ? "bg-gray-100/70" : "bg-white/70"
              } ${
                SEVERITY_BORDER[beast.severity]
              } ${isSelected ? "ring-2 ring-clinic-amber shadow-glow -translate-y-0.5" : "hover:-translate-y-0.5 hover:shadow-md"} ${
                critical ? "animate-pulse-danger" : ""
              } ${hasResonance ? "shadow-inner" : ""}`}
            >
              {isIsolated && (
                <div className="absolute top-1.5 left-1.5 text-xs bg-gray-500/80 text-white px-1.5 py-0.5 rounded-md z-10">
                  🚪 隔离中
                </div>
              )}
              {hasResonance && (
                <div className="absolute top-1.5 left-1.5 text-xs bg-clinic-amber/80 text-white px-1.5 py-0.5 rounded-md z-10">
                  ⚡元素共鸣
                </div>
              )}
              <div className="flex gap-3">
                <div className={`text-4xl flex-shrink-0 self-center w-14 h-14 flex items-center justify-center rounded-xl shadow-inner border border-clinic-border/40 ${
                  isIsolated ? "grayscale opacity-60" : ""
                } ${
                  beast.emotion?.level === "furious" || beast.emotion?.level === "irritated"
                    ? "bg-gradient-to-br from-red-50 to-orange-50"
                    : "bg-gradient-to-br from-white to-gray-50"
                }`}>
                  {breed?.emoji}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-clinic-deep truncate">{beast.name}</span>
                    <span className="text-xs">{ELEMENT_EMOJI[breed?.element || "neutral"]}</span>
                    <span className={`tag border ${SEVERITY_COLORS[beast.severity]}`}>
                      {critical && <AlertTriangle className="w-3 h-3" />}
                      {SEVERITY_NAMES[beast.severity]}
                    </span>
                    <span className={`text-lg ml-auto ${emotionInfo.color}`} title={`情绪：${emotionInfo.name} (${emotionValue})`}>
                      {emotionInfo.emoji}
                    </span>
                  </div>
                  <div className="text-xs text-gray-600 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="opacity-70">品种：</span>
                      <span className="font-medium">{breed?.name}</span>
                      <span className="opacity-70">·</span>
                      <span className="opacity-70">⭐{"★".repeat(breed?.rarity || 1)}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span>💊</span>
                      <span className="font-medium text-clinic-crisis">{DISEASE_NAMES[beast.disease]}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <User className="w-3 h-3" />
                      <span className="truncate">{beast.ownerName}</span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); dismissBeast(beast.id); }}
                  className="absolute top-1.5 right-1.5 p-1 rounded-full text-gray-400 hover:text-clinic-crisis hover:bg-red-50 transition-colors"
                  title="拒诊"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3 h-3 text-gray-500" />
                  <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        waitRatio < 0.5 ? "bg-clinic-jade" : waitRatio < 0.8 ? "bg-clinic-amber" : "bg-clinic-crisis"
                      }`}
                      style={{ width: `${waitRatio * 100}%` }}
                    />
                  </div>
                  <span className={`font-semibold tabular-nums ${waitRatio > 0.8 ? "text-clinic-crisis" : "text-gray-600"}`}>
                    等{beast.waitHours}h
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Heart className={`w-3 h-3 ${beast.satisfaction < 50 ? "text-clinic-crisis" : "text-pink-400"}`} />
                  <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        beast.satisfaction > 70 ? "bg-pink-400" : beast.satisfaction > 40 ? "bg-clinic-amber" : "bg-clinic-crisis"
                      }`}
                      style={{ width: `${beast.satisfaction}%` }}
                    />
                  </div>
                  <span className="tabular-nums text-gray-600">{beast.satisfaction}</span>
                </div>
              </div>

              <div className="mt-2 flex items-center gap-2 text-xs">
                <span className={`px-1.5 py-0.5 rounded-md ${emotionInfo.bg} ${emotionInfo.color} font-medium`}>
                  {emotionInfo.emoji} {emotionInfo.name}
                </span>
                <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      emotionValue < 30 ? "bg-clinic-jade" :
                      emotionValue < 60 ? "bg-blue-400" :
                      emotionValue < 80 ? "bg-clinic-amber" : "bg-clinic-crisis"
                    }`}
                    style={{ width: `${emotionValue}%` }}
                  />
                </div>
                <span className="tabular-nums text-gray-500">{emotionValue}</span>
              </div>

              {isSelected && (
                <div className="mt-2 space-y-2 animate-fade">
                  <div className="p-2 rounded-lg bg-clinic-jade/5 border border-clinic-jade/20 text-xs">
                    <div className="font-semibold text-clinic-deep flex items-center gap-1 mb-1">
                      <span>🩺</span> 症状表现：
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {beast.symptoms.map(s => (
                        <span key={s} className="tag bg-white border border-clinic-border/60 text-clinic-deep">
                          {s}
                        </span>
                      ))}
                    </div>
                    <div className="text-[11px] text-gray-500 italic mt-1">
                      💡 提示：根据症状选择正确的药材组合才能治愈哦
                    </div>
                  </div>

                  <button
                    onClick={(e) => { e.stopPropagation(); toggleIsolation(beast.id); }}
                    className={`w-full py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all ${
                      isIsolated
                        ? "bg-gray-200 text-gray-600 hover:bg-gray-300"
                        : stabilization.isolationSlots.length >= stabilization.maxIsolationSlots
                        ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                        : "bg-clinic-amber/20 text-clinic-deep hover:bg-clinic-amber/30 border border-clinic-amber/40"
                    }`}
                    disabled={!isIsolated && stabilization.isolationSlots.length >= stabilization.maxIsolationSlots}
                  >
                    <DoorOpen className="w-3.5 h-3.5" />
                    {isIsolated ? "解除隔离" : "临时隔离"}
                    {!isIsolated && ` (${STABILIZATION_DATA.isolation.cost}金)`}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-3 pt-3 border-t border-clinic-border/30 text-xs text-gray-500 space-y-1">
        <div className="flex items-center gap-2">
          <span>🌤️</span>
          <span>天气影响：当前天气会影响情绪变化速度</span>
        </div>
        <div className="flex items-center gap-2">
          <span>⭐</span>
          <span>声望越高，灵兽越耐心，情绪越稳定</span>
        </div>
      </div>
    </div>
  );
}
