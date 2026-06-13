import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  Beast,
  Bed,
  Staff,
  MedicalRecord,
  Transaction,
  BeastRelationship,
  Notification,
  DiseaseType,
  Severity,
  WeatherType,
  TreatmentResult,
  EmotionLevel,
  StabilizationState,
  QueueMood,
} from "@/types/game";
import {
  BREEDS,
  HERBS,
  PRESCRIPTIONS,
  INITIAL_STAFF,
  INITIAL_BEDS,
  DISEASE_SYMPTOMS,
  OWNER_NAMES,
  BEAST_NAMES,
  NOTES_SUCCESS,
  NOTES_FAIL,
  DISEASE_NAMES,
  DISEASE_PAIN_FACTORS,
  WEATHER_EMOTION_MODIFIERS,
  ELEMENT_RESONANCE_BOOST,
  STABILIZATION_DATA,
} from "@/data/gameData";

const DISEASE_TYPES: DiseaseType[] = [
  "fever", "cold", "poisoning", "fatigue", "fracture",
  "mana_disorder", "curse", "parasite", "dehydration", "allergy",
];

const SEVERITIES: { sev: Severity; hours: number }[] = [
  { sev: "mild", hours: 6 },
  { sev: "moderate", hours: 9 },
  { sev: "severe", hours: 12 },
  { sev: "critical", hours: 14 },
];

const WEATHERS: WeatherType[] = ["sunny", "cloudy", "rainy", "stormy", "misty"];

function uid(prefix = "id"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function rand<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function generateRandomBeast(day: number, time: number, weather: WeatherType = "sunny"): Beast {
  const breed = rand(BREEDS.filter(b => b.rarity <= Math.min(5, 2 + Math.floor(day / 5))));
  const disease = rand(DISEASE_TYPES);
  const sevIdx = Math.min(3, Math.floor(Math.random() * Math.min(4, 1 + Math.floor(day / 4))));
  const severity = SEVERITIES[sevIdx].sev;
  const allSyms = DISEASE_SYMPTOMS[disease];
  const symCount = randomInt(2, 4);
  const picked: string[] = [];
  while (picked.length < symCount) {
    const s = rand(allSyms);
    if (!picked.includes(s)) picked.push(s);
  }
  const painFactor = DISEASE_PAIN_FACTORS[disease] || 10;
  const sevMult = { mild: 0.6, moderate: 1, severe: 1.4, critical: 1.8 }[severity] || 1;
  const weatherMod = WEATHER_EMOTION_MODIFIERS[weather] || 0;
  const baseEmotion = painFactor * sevMult + weatherMod + randomInt(-5, 10);
  const initialValue = Math.max(0, Math.min(100, baseEmotion));
  let emotionLevel: EmotionLevel = "calm";
  if (initialValue >= 90) emotionLevel = "furious";
  else if (initialValue >= 70) emotionLevel = "irritated";
  else if (initialValue >= 45) emotionLevel = "anxious";
  else if (initialValue >= 20) emotionLevel = "restless";
  return {
    id: uid("beast"),
    breedId: breed.id,
    name: rand(BEAST_NAMES),
    age: randomInt(1, 10),
    stage: 0,
    disease,
    severity,
    symptoms: picked,
    trustLevel: randomInt(0, 20),
    waitHours: 0,
    satisfaction: 100,
    ownerName: rand(OWNER_NAMES),
    arrivedAt: time,
    emotion: {
      level: emotionLevel,
      value: initialValue,
      painAmplified: false,
      lastAffectedBy: null,
    },
    isolated: false,
    isolationTimeRemaining: 0,
  };
}

function calcTreatmentHours(severity: Severity, staffBoost: boolean): number {
  const base = SEVERITIES.find(s => s.sev === severity)?.hours ?? 8;
  return staffBoost ? Math.ceil(base * 0.7) : base;
}

export function guessDiseaseFromSymptoms(symptoms: string[]): { disease: DiseaseType; matchRate: number }[] {
  const results: { disease: DiseaseType; matchRate: number }[] = [];
  for (const disease of DISEASE_TYPES) {
    const diseaseSyms = DISEASE_SYMPTOMS[disease];
    const matched = symptoms.filter(s => diseaseSyms.includes(s)).length;
    const matchRate = Math.floor((matched / symptoms.length) * 100);
    results.push({ disease, matchRate });
  }
  return results.sort((a, b) => b.matchRate - a.matchRate);
}

export interface GameState {
  money: number;
  reputation: number;
  currentDay: number;
  currentTime: number;
  weather: WeatherType;
  isPaused: boolean;
  speed: number;
  waitingQueue: Beast[];
  beds: Bed[];
  inventory: Record<string, number>;
  staff: Staff[];
  discoveredBreeds: string[];
  medicalRecords: MedicalRecord[];
  beastRelationships: Record<string, BeastRelationship>;
  transactions: Transaction[];
  notifications: Notification[];
  selectedBeastId: string | null;
  selectedBedId: string | null;
  lastBeastSpawn: number;
  queueMood: QueueMood;
  stabilization: StabilizationState;

  // Actions
  togglePause: () => void;
  setSpeed: (s: number) => void;
  selectBeast: (id: string | null) => void;
  selectBed: (id: string | null) => void;
  dismissBeast: (id: string) => void;
  assignBedAndTreat: (beastId: string, bedId: string, staffId: string | null, herbIds: string[], playerDiagnosis: DiseaseType | null) => void;
  purchaseHerb: (herbId: string, qty: number) => void;
  collectFromBed: (bedId: string) => void;
  addNotification: (type: Notification["type"], message: string) => void;
  clearNotification: (id: string) => void;
  resetGame: () => void;
  tickGame: (steps?: number) => void;
  _spawnInitialBeasts: () => void;
  _addTransaction: (type: Transaction["type"], category: string, amount: number, description: string) => void;
  _dailySettlement: () => void;
  startPatrol: () => void;
  ringCalmingBell: () => void;
  toggleIsolation: (beastId: string) => void;
  _updateQueueEmotions: () => void;
  _recalcQueueMood: () => void;
}

function createInitialBeds(): Bed[] {
  return INITIAL_BEDS.map(b => ({
    id: b.id,
    name: b.name,
    status: "empty",
    assignedBeastId: null,
    assignedStaffId: null,
    treatmentProgress: 0,
    treatmentTotal: 0,
    result: "pending",
    currentPrescriptionHerbs: [],
    playerDiagnosis: null,
    startedAt: null,
    beastSnapshot: null,
  }));
}

function createInitialInventory(): Record<string, number> {
  const inv: Record<string, number> = {};
  HERBS.forEach(h => { inv[h.id] = 5; });
  return inv;
}

function buildInitialState() {
  return {
    money: 500,
    reputation: 50,
    currentDay: 1,
    currentTime: 8,
    weather: "sunny" as WeatherType,
    isPaused: false,
    speed: 1,
    waitingQueue: [] as Beast[],
    beds: createInitialBeds(),
    inventory: createInitialInventory(),
    staff: JSON.parse(JSON.stringify(INITIAL_STAFF)),
    discoveredBreeds: [] as string[],
    medicalRecords: [] as MedicalRecord[],
    beastRelationships: {} as Record<string, BeastRelationship>,
    transactions: [] as Transaction[],
    notifications: [] as Notification[],
    selectedBeastId: null,
    selectedBedId: null,
    lastBeastSpawn: 8,
    queueMood: {
      overallLevel: "calm" as EmotionLevel,
      overallValue: 0,
      unrestIndex: 0,
      elementGroups: {},
    },
    stabilization: {
      patrol: {
        type: "patrol" as const,
        active: false,
        duration: STABILIZATION_DATA.patrol.duration,
        remaining: 0,
        cooldown: STABILIZATION_DATA.patrol.cooldown,
        cooldownRemaining: 0,
      },
      calmingBell: {
        type: "calming_bell" as const,
        active: false,
        duration: STABILIZATION_DATA.calming_bell.duration,
        remaining: 0,
        cooldown: STABILIZATION_DATA.calming_bell.cooldown,
        cooldownRemaining: 0,
      },
      isolationSlots: [],
      maxIsolationSlots: STABILIZATION_DATA.isolation.maxSlots,
    },
  };
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      ...buildInitialState(),

      togglePause: () => set(s => ({ isPaused: !s.isPaused })),
      setSpeed: (s: number) => set({ speed: s }),
      selectBeast: (id) => set({ selectedBeastId: id, selectedBedId: null }),
      selectBed: (id) => set({ selectedBedId: id, selectedBeastId: null }),

      addNotification: (type, message) => set(s => ({
        notifications: [{
          id: uid("notif"),
          type, message, timestamp: Date.now(),
        }, ...s.notifications].slice(0, 30),
      })),
      clearNotification: (id) => set(s => ({
        notifications: s.notifications.filter(n => n.id !== id),
      })),

      _addTransaction: (type, category, amount, description) => {
        const { currentDay, currentTime } = get();
        set(s => ({
          transactions: [...s.transactions, {
            id: uid("tx"),
            date: `第${currentDay}天 ${Math.floor(currentTime).toString().padStart(2, "0")}:${(Math.floor(currentTime % 1 * 60)).toString().padStart(2, "0")}`,
            day: currentDay,
            type, category, amount, description,
          }],
        }));
      },

      _spawnInitialBeasts: () => {
        const { currentDay, currentTime, weather } = get();
        const initial: Beast[] = [];
        const count = randomInt(1, 2);
        for (let i = 0; i < count; i++) initial.push(generateRandomBeast(currentDay, currentTime, weather));
        set({ waitingQueue: initial });
        setTimeout(() => get()._recalcQueueMood(), 0);
      },

      dismissBeast: (id) => {
        const s = get();
        const beast = s.waitingQueue.find(b => b.id === id);
        if (!beast) return;
        const breed = BREEDS.find(b => b.id === beast.breedId);
        const loss = Math.min(s.reputation, 5 + Math.ceil(beast.satisfaction / 50));
        const newIsolationSlots = s.stabilization.isolationSlots.filter(slotId => slotId !== id);
        set(st => ({
          waitingQueue: st.waitingQueue.filter(b => b.id !== id),
          reputation: Math.max(0, st.reputation - loss),
          selectedBeastId: st.selectedBeastId === id ? null : st.selectedBeastId,
          stabilization: {
            ...st.stabilization,
            isolationSlots: newIsolationSlots,
          },
        }));
        get().addNotification("warning", `拒绝治疗${breed?.name || "灵兽"}(名：${beast.name})，声望-${loss}`);
        get()._recalcQueueMood();
      },

      purchaseHerb: (herbId, qty) => {
        const herb = HERBS.find(h => h.id === herbId);
        if (!herb) return;
        const totalCost = herb.price * qty;
        const s = get();
        if (s.money < totalCost) {
          s.addNotification("error", "金钱不足，无法采购药材");
          return;
        }
        set(st => ({
          money: st.money - totalCost,
          inventory: { ...st.inventory, [herbId]: (st.inventory[herbId] ?? 0) + qty },
        }));
        get()._addTransaction("expense", "药材采购", totalCost, `采购 ${herb.name} x${qty}`);
        get().addNotification("success", `采购 ${herb.name} x${qty}，花费${totalCost}金`);
      },

      assignBedAndTreat: (beastId, bedId, staffId, herbIds, playerDiagnosis) => {
        const s = get();
        const beast = s.waitingQueue.find(b => b.id === beastId);
        const bed = s.beds.find(b => b.id === bedId);
        if (!beast || !bed || bed.status !== "empty") {
          s.addNotification("error", "分配失败：灵兽或床位不可用");
          return;
        }
        for (const hid of herbIds) {
          if ((s.inventory[hid] ?? 0) < 1) {
            s.addNotification("error", `药材不足`);
            return;
          }
        }
        if (staffId) {
          const st = s.staff.find(x => x.id === staffId);
          if (!st || st.status !== "idle") {
            s.addNotification("error", "该护理员当前不可用");
            return;
          }
        }

        const newInventory = { ...s.inventory };
        herbIds.forEach(hid => { newInventory[hid] = (newInventory[hid] ?? 0) - 1; });
        const herbsCost = herbIds.reduce((sum, hid) => {
          const h = HERBS.find(x => x.id === hid);
          return sum + (h?.price ?? 0);
        }, 0);

        const hasStaff = !!staffId;
        const staffSkillBonus = staffId ? (s.staff.find(x => x.id === staffId)?.skillLevel ?? 1) * 5 : 0;
        void staffSkillBonus;

        const totalHours = calcTreatmentHours(beast.severity, hasStaff);

        const newBeds = s.beds.map(b => b.id === bedId ? {
          ...b,
          status: "occupied" as const,
          assignedBeastId: beastId,
          assignedStaffId: staffId,
          treatmentProgress: 0,
          treatmentTotal: totalHours,
          result: "pending" as const,
          currentPrescriptionHerbs: [...herbIds],
          playerDiagnosis,
          startedAt: s.currentTime,
          beastSnapshot: {
            id: beast.id,
            breedId: beast.breedId,
            name: beast.name,
            disease: beast.disease,
            severity: beast.severity,
            satisfaction: beast.satisfaction,
            symptoms: beast.symptoms,
          },
        } : b);

        const newStaff = s.staff.map(st => st.id === staffId ? { ...st, status: "working" as const, assignedBedId: bedId } : st);

        const newDiscovered = s.discoveredBreeds.includes(beast.breedId)
          ? s.discoveredBreeds : [...s.discoveredBreeds, beast.breedId];

        const newIsolationSlots = s.stabilization.isolationSlots.filter(slotId => slotId !== beastId);

        set(st => ({
          waitingQueue: st.waitingQueue.filter(b => b.id !== beastId),
          beds: newBeds,
          staff: newStaff,
          inventory: newInventory,
          money: st.money - herbsCost,
          discoveredBreeds: newDiscovered,
          selectedBeastId: null,
          stabilization: {
            ...st.stabilization,
            isolationSlots: newIsolationSlots,
          },
        }));
        get()._addTransaction("expense", "药材消耗", herbsCost, `${beast.name} 治疗消耗药材`);
        get().addNotification("info", `${beast.name} 已入住 ${bed.name}，预计${totalHours}小时治疗`);
        get()._recalcQueueMood();
      },

      collectFromBed: (bedId) => {
        const s = get();
        const bed = s.beds.find(b => b.id === bedId);
        if (!bed || bed.result === "pending" || !bed.beastSnapshot) return;
        const beast = bed.beastSnapshot;

        const bedBeastId = bed.assignedBeastId;
        const treatmentHerbs = bed.currentPrescriptionHerbs;
        const matchedPresc = PRESCRIPTIONS.find(p =>
          JSON.stringify([...p.herbIds].sort()) === JSON.stringify([...treatmentHerbs].sort())
        );
        const usedPrescNames = matchedPresc ? matchedPresc.name : "自拟方";
        void usedPrescNames;

        const breed = BREEDS.find(b => b.id === (beast?.breedId || ""));

        if (bed.result === "success" && beast && breed) {
          const severityMult = { mild: 1, moderate: 1.4, severe: 1.8, critical: 2.3 }[beast.severity] || 1;
          const satMult = beast.satisfaction / 100;
          const reputationBonus = s.reputation / 100;
          const revenue = Math.floor(breed.baseFees * severityMult * (0.8 + 0.4 * satMult) * (1 + reputationBonus * 0.3));
          let repGain = Math.ceil(3 * severityMult * satMult);
          const trustGain = Math.ceil(10 * severityMult * satMult);

          const diagnosisCorrect = bed.playerDiagnosis === beast.disease;
          if (diagnosisCorrect) {
            repGain += 2;
          }

          let evolved = false;
          let newStage = 0;
          const prevRel = s.beastRelationships[breed.id];
          const prevVisits = prevRel?.visits ?? 0;
          const prevTrust = prevRel?.trust ?? 0;
          const newVisits = prevVisits + 1;
          const newTrust = prevTrust + trustGain;
          const nextStage = Math.floor(newTrust / 25);
          if (nextStage > (prevRel?.highestStage ?? 0) && breed.evolutionEmojis[nextStage]) {
            evolved = true;
            newStage = nextStage;
          }
          void newStage;

          const notes = rand(NOTES_SUCCESS);
          const days = 1;
          const daysToHeal = days;

          const record: MedicalRecord = {
            id: uid("rec"),
            beastId: bedBeastId!,
            breedId: breed.id,
            beastName: beast.name,
            date: `第${s.currentDay}天`,
            disease: beast.disease,
            severity: beast.severity,
            prescriptions: treatmentHerbs,
            success: true,
            revenue,
            daysToHeal,
            evolved,
            notes: evolved ? `${notes} 灵兽发生了进化！` : notes,
          };

          const newRel: BeastRelationship = {
            breedId: breed.id,
            trust: newTrust,
            visits: newVisits,
            evolved: evolved || prevRel?.evolved || false,
            highestStage: Math.max(nextStage, prevRel?.highestStage ?? 0),
          };

          set(st => ({
            money: st.money + revenue,
            reputation: Math.min(100, st.reputation + repGain),
            beastRelationships: { ...st.beastRelationships, [breed.id]: newRel },
            medicalRecords: [record, ...st.medicalRecords],
          }));
          get()._addTransaction("income", "诊金收入", revenue, `治愈 ${breed.name}·${beast.name}${evolved ? "(进化加成)" : ""}`);
          const evolveMsg = evolved ? " 🎉灵兽发生进化！额外获得加成！" : "";
          const diagMsg = diagnosisCorrect ? " 🔍诊断正确！" : "";
          get().addNotification("success", `治愈成功！获得 ${revenue} 金，声望+${repGain}，亲密度+${trustGain}${diagMsg}${evolveMsg}`);
        } else if (bed.result === "fail" && beast) {
          const penaltyMoney = Math.floor(s.money * 0.05) + 20;
          const penaltyRep = 5;
          const breedName = breed?.name || "灵兽";

          const notes = rand(NOTES_FAIL);
          const record: MedicalRecord = {
            id: uid("rec"),
            beastId: bedBeastId!,
            breedId: beast.breedId,
            beastName: beast.name,
            date: `第${s.currentDay}天`,
            disease: beast.disease,
            severity: beast.severity,
            prescriptions: treatmentHerbs,
            success: false,
            revenue: -penaltyMoney,
            daysToHeal: Math.max(1, Math.ceil((s.currentTime - (bed.startedAt ?? s.currentTime)) / 24) || 1),
            evolved: false,
            notes,
          };

          set(st => ({
            money: Math.max(0, st.money - penaltyMoney),
            reputation: Math.max(0, st.reputation - penaltyRep),
            medicalRecords: [record, ...st.medicalRecords],
          }));
          get()._addTransaction("expense", "误诊赔偿", penaltyMoney, `${breedName}·${beast.name} 治疗失败赔偿`);
          const realDiseaseName = DISEASE_NAMES[beast.disease];
          get().addNotification("error", `治疗失败！确诊为「${realDiseaseName}」。赔偿 ${penaltyMoney} 金，声望-${penaltyRep}`);
        }

        // Release staff & bed
        const newBeds = s.beds.map(b => b.id === bedId ? {
          ...b,
          status: "empty" as const,
          assignedBeastId: null,
          assignedStaffId: null,
          treatmentProgress: 0,
          treatmentTotal: 0,
          result: "pending" as const,
          currentPrescriptionHerbs: [],
          playerDiagnosis: null,
          startedAt: null,
          beastSnapshot: null,
        } : b);
        const staffToRelease = bed.assignedStaffId;
        const newStaff = s.staff.map(st => st.id === staffToRelease ? {
          ...st, status: "idle" as const, assignedBedId: null,
        } : st);

        set({ beds: newBeds, staff: newStaff, selectedBedId: null });
      },

      _dailySettlement: () => {
        const s = get();
        const totalWage = s.staff.reduce((sum, st) => sum + st.dailyWage, 0);
        const day = s.currentDay;
        const newWeather = rand(WEATHERS);

        // 天气事件
        let eventMsg = "";
        let bonusMoney = 0;
        if (newWeather === "misty") { bonusMoney = -20; eventMsg = "大雾天气，客人稀少。"; }
        else if (newWeather === "stormy") { bonusMoney = -30; eventMsg = "雷暴天气，采购运输受阻。"; }
        else if (newWeather === "sunny") { bonusMoney = 10; eventMsg = "晴朗天气，心情舒畅。"; }

        const newRelStaff = s.staff.map(st => {
          const isAssignedToActiveBed = s.beds.some(b =>
            b.status === "occupied" && b.result === "pending" && b.assignedStaffId === st.id
          );
          if (isAssignedToActiveBed) return st;
          return { ...st, status: "idle" as const, assignedBedId: null };
        });

        set(st => ({
          currentDay: day + 1,
          currentTime: 8,
          weather: newWeather,
          staff: newRelStaff,
          money: Math.max(0, st.money - totalWage + bonusMoney),
          lastBeastSpawn: 8,
        }));
        get()._addTransaction("expense", "员工工资", totalWage, `第${day}天员工薪资`);
        if (bonusMoney !== 0) {
          get()._addTransaction(
            bonusMoney >= 0 ? "income" : "expense",
            "天气事件",
            Math.abs(bonusMoney),
            `第${day}天结算：${eventMsg} (${bonusMoney >= 0 ? "+" : ""}${bonusMoney}金)`
          );
        }
        get().addNotification("info", `=== 第${day}天结算 === 支付薪资${totalWage}金。${eventMsg} 新的一天开始啦！`);
      },

      _recalcQueueMood: () => {
        const s = get();
        const queue = s.waitingQueue;
        if (queue.length === 0) {
          set({
            queueMood: {
              overallLevel: "calm",
              overallValue: 0,
              unrestIndex: 0,
              elementGroups: {},
            },
          });
          return;
        }
        const totalValue = queue.reduce((sum, b) => sum + b.emotion.value, 0);
        const avgValue = totalValue / queue.length;
        let overallLevel: EmotionLevel = "calm";
        if (avgValue >= 90) overallLevel = "furious";
        else if (avgValue >= 70) overallLevel = "irritated";
        else if (avgValue >= 45) overallLevel = "anxious";
        else if (avgValue >= 20) overallLevel = "restless";

        const unrestCount = queue.filter(b => b.emotion.value >= 50).length;
        const unrestIndex = Math.floor((unrestCount / queue.length) * 100);

        const elementGroups: Record<string, number> = {};
        for (const b of queue) {
          const breed = BREEDS.find(br => br.id === b.breedId);
          if (breed) {
            elementGroups[breed.element] = (elementGroups[breed.element] || 0) + 1;
          }
        }

        set({
          queueMood: {
            overallLevel,
            overallValue: Math.round(avgValue),
            unrestIndex,
            elementGroups,
          },
        });
      },

      _updateQueueEmotions: () => {
        const s = get();
        const queue = s.waitingQueue;
        if (queue.length === 0) {
          get()._recalcQueueMood();
          return;
        }

        const weatherMod = WEATHER_EMOTION_MODIFIERS[s.weather] || 0;
        const repMod = (50 - s.reputation) * 0.15;
        const baseDecayPerHour = 1.5;

        const elementMap: Record<string, Beast[]> = {};
        for (const b of queue) {
          if (b.isolated) continue;
          const breed = BREEDS.find(br => br.id === b.breedId);
          if (breed) {
            if (!elementMap[breed.element]) elementMap[breed.element] = [];
            elementMap[breed.element].push(b);
          }
        }

        let collectiveUnrestTriggered = false;
        const avgEmotion = queue.reduce((sum, b) => sum + b.emotion.value, 0) / queue.length;
        if (avgEmotion >= 65 && queue.length >= 3) {
          collectiveUnrestTriggered = true;
        }

        const newQueue: Beast[] = queue.map(beast => {
          let newValue = beast.emotion.value;

          newValue += baseDecayPerHour + weatherMod * 0.1 + repMod * 0.1;

          const painFactor = DISEASE_PAIN_FACTORS[beast.disease] || 10;
          const sevMult = { mild: 0.4, moderate: 0.8, severe: 1.2, critical: 1.6 }[beast.severity] || 1;
          newValue += painFactor * sevMult * 0.05;

          if (!beast.isolated) {
            const breed = BREEDS.find(b => b.id === beast.breedId);
            if (breed && elementMap[breed.element] && elementMap[breed.element].length >= 2) {
              const sameElementBeasts = elementMap[breed.element].filter(b => b.id !== beast.id);
              const avgSameElement = sameElementBeasts.length > 0
                ? sameElementBeasts.reduce((sum, b) => sum + b.emotion.value, 0) / sameElementBeasts.length
                : beast.emotion.value;
              const diff = avgSameElement - beast.emotion.value;
              if (diff > 0) {
                newValue += diff * 0.15 + ELEMENT_RESONANCE_BOOST * 0.05;
              }
            }

            if (collectiveUnrestTriggered) {
              newValue += 3;
            }
          } else {
            newValue += STABILIZATION_DATA.isolation.isolationEffect * 0.1;
          }

          if (s.stabilization.patrol.active) {
            newValue += STABILIZATION_DATA.patrol.effectPerTick;
          }

          newValue = Math.max(0, Math.min(100, newValue));

          let newLevel: EmotionLevel = "calm";
          if (newValue >= 90) newLevel = "furious";
          else if (newValue >= 70) newLevel = "irritated";
          else if (newValue >= 45) newLevel = "anxious";
          else if (newValue >= 20) newLevel = "restless";

          const painAmplified = newValue >= 60 && beast.severity !== "mild";

          return {
            ...beast,
            emotion: {
              ...beast.emotion,
              level: newLevel,
              value: Math.round(newValue),
              painAmplified,
            },
          };
        });

        let extraRepLoss = 0;
        const finalQueue: Beast[] = [];
        for (const b of newQueue) {
          if (b.emotion.value >= 95 && b.waitHours > 5) {
            extraRepLoss += 5;
            const breedName = BREEDS.find(x => x.id === b.breedId)?.name || "灵兽";
            get().addNotification("error", `${breedName}·${b.name} 因情绪失控愤而离去！声望-5`);
          } else {
            finalQueue.push(b);
          }
        }

        const newStab = { ...s.stabilization };
        if (newStab.patrol.active) {
          newStab.patrol = {
            ...newStab.patrol,
            remaining: newStab.patrol.remaining - 1,
          };
          if (newStab.patrol.remaining <= 0) {
            newStab.patrol.active = false;
            newStab.patrol.cooldownRemaining = newStab.patrol.cooldown;
          }
        } else if (newStab.patrol.cooldownRemaining > 0) {
          newStab.patrol.cooldownRemaining -= 1;
        }

        if (newStab.calmingBell.cooldownRemaining > 0) {
          newStab.calmingBell.cooldownRemaining -= 1;
        }

        const isolationToRelease: string[] = [];
        const queueWithTimers = finalQueue.map(b => {
          if (!b.isolated) return b;
          const newTime = b.isolationTimeRemaining - 1;
          if (newTime <= 0) {
            isolationToRelease.push(b.id);
          }
          return { ...b, isolationTimeRemaining: Math.max(0, newTime) };
        });

        const updatedSlots = newStab.isolationSlots.filter(id => !isolationToRelease.includes(id));
        newStab.isolationSlots = updatedSlots;

        const updatedQueue = queueWithTimers.map(b => {
          const shouldBeIsolated = updatedSlots.includes(b.id);
          if (shouldBeIsolated && !b.isolated) {
            return { ...b, isolated: true };
          }
          if (!shouldBeIsolated && b.isolated) {
            return { ...b, isolated: false, isolationTimeRemaining: 0 };
          }
          return b;
        });

        set({
          waitingQueue: updatedQueue,
          stabilization: newStab,
          reputation: Math.max(0, s.reputation - extraRepLoss),
        });

        get()._recalcQueueMood();
      },

      startPatrol: () => {
        const s = get();
        if (s.stabilization.patrol.active) {
          s.addNotification("warning", "巡查正在进行中");
          return;
        }
        if (s.stabilization.patrol.cooldownRemaining > 0) {
          s.addNotification("warning", `巡查冷却中，还需 ${s.stabilization.patrol.cooldownRemaining} 小时`);
          return;
        }
        const idleStaff = s.staff.find(st => st.status === "idle");
        if (!idleStaff) {
          s.addNotification("error", "没有空闲的护理员可以巡查");
          return;
        }

        set(st => ({
          stabilization: {
            ...st.stabilization,
            patrol: {
              ...st.stabilization.patrol,
              active: true,
              remaining: st.stabilization.patrol.duration,
            },
          },
        }));
        get().addNotification("info", `护理员 ${idleStaff.name} 开始在候诊区巡查安抚`);
      },

      ringCalmingBell: () => {
        const s = get();
        if (s.stabilization.calmingBell.cooldownRemaining > 0) {
          s.addNotification("warning", `安抚铃冷却中，还需 ${s.stabilization.calmingBell.cooldownRemaining} 小时`);
          return;
        }
        const cost = STABILIZATION_DATA.calming_bell.cost;
        if (s.money < cost) {
          s.addNotification("error", "金钱不足，无法使用安抚铃");
          return;
        }

        const effect = STABILIZATION_DATA.calming_bell.instantEffect;
        const newQueue = s.waitingQueue.map(b => {
          const newValue = Math.max(0, b.emotion.value + effect);
          let newLevel: EmotionLevel = "calm";
          if (newValue >= 90) newLevel = "furious";
          else if (newValue >= 70) newLevel = "irritated";
          else if (newValue >= 45) newLevel = "anxious";
          else if (newValue >= 20) newLevel = "restless";
          return {
            ...b,
            emotion: {
              ...b.emotion,
              value: Math.round(newValue),
              level: newLevel,
            },
          };
        });

        set(st => ({
          waitingQueue: newQueue,
          money: st.money - cost,
          stabilization: {
            ...st.stabilization,
            calmingBell: {
              ...st.stabilization.calmingBell,
              cooldownRemaining: st.stabilization.calmingBell.cooldown,
            },
          },
        }));
        get()._addTransaction("expense", "安抚措施", cost, "使用安抚铃");
        get().addNotification("success", `🔔 安抚铃响起，全体躁动值降低！`);
        get()._recalcQueueMood();
      },

      toggleIsolation: (beastId: string) => {
        const s = get();
        const beast = s.waitingQueue.find(b => b.id === beastId);
        if (!beast) return;

        const slots = s.stabilization.isolationSlots;
        const isIsolated = slots.includes(beastId);

        if (isIsolated) {
          const newSlots = slots.filter(id => id !== beastId);
          const newQueue = s.waitingQueue.map(b =>
            b.id === beastId ? { ...b, isolated: false, isolationTimeRemaining: 0 } : b
          );
          set(st => ({
            waitingQueue: newQueue,
            stabilization: {
              ...st.stabilization,
              isolationSlots: newSlots,
            },
          }));
          get().addNotification("info", `${beast.name} 解除隔离，回到候诊区`);
        } else {
          if (slots.length >= s.stabilization.maxIsolationSlots) {
            s.addNotification("error", "隔离栏位已满");
            return;
          }
          const cost = STABILIZATION_DATA.isolation.cost;
          if (s.money < cost) {
            s.addNotification("error", "金钱不足，无法隔离");
            return;
          }
          const newSlots = [...slots, beastId];
          const newQueue = s.waitingQueue.map(b =>
            b.id === beastId ? { ...b, isolated: true, isolationTimeRemaining: STABILIZATION_DATA.isolation.duration } : b
          );
          set(st => ({
            waitingQueue: newQueue,
            money: st.money - cost,
            stabilization: {
              ...st.stabilization,
              isolationSlots: newSlots,
            },
          }));
          get()._addTransaction("expense", "安抚措施", cost, `隔离 ${beast.name}`);
          get().addNotification("info", `🚪 ${beast.name} 被临时隔离，情绪将逐渐平复`);
        }
        get()._recalcQueueMood();
      },

      resetGame: () => {
        set(buildInitialState());
        setTimeout(() => get()._spawnInitialBeasts(), 100);
      },

      tickGame: (steps = 1) => {
        for (let i = 0; i < steps; i++) {
          const s = get();
          if (s.isPaused) return;

          const newTime = s.currentTime + 1;
          let dayPassed = false;
          if (newTime >= 24) { dayPassed = true; }

          const state = { ...s };

          // 1. 队列恶化
          const newQueue: Beast[] = state.waitingQueue.map(b => {
            const waited = b.waitHours + 1;
            let sev = b.severity;
            const sat = Math.max(0, b.satisfaction - randomInt(2, 5));
            if (waited > 4 && sev === "mild") sev = "moderate";
            else if (waited > 7 && sev === "moderate") sev = "severe";
            else if (waited > 10 && sev === "severe") sev = "critical";
            return { ...b, waitHours: waited, severity: sev, satisfaction: sat };
          });
          const stillWaiting: Beast[] = [];
          let repLossQueue = 0;
          for (const b of newQueue) {
            if (b.waitHours > 14) {
              repLossQueue += 8;
              const breedName = BREEDS.find(x => x.id === b.breedId)?.name || "灵兽";
              get().addNotification("warning", `${breedName}·${b.name} 等待太久，失望离去。声望-8`);
            } else stillWaiting.push(b);
          }
          state.waitingQueue = stillWaiting;
          state.reputation = Math.max(0, state.reputation - repLossQueue);

          // 2. 治疗进度
          const newBeds = state.beds.map(b => {
            if (b.status !== "occupied" || b.result !== "pending") return b;
            const staffBonus = b.assignedStaffId ? 1.3 : 1;
            const newProgress = b.treatmentProgress + staffBonus;
            let result: TreatmentResult = b.result;
            if (newProgress >= b.treatmentTotal) {
              const herbs = b.currentPrescriptionHerbs;
              const matchedPresc = PRESCRIPTIONS.find(p =>
                JSON.stringify([...p.herbIds].sort()) === JSON.stringify([...herbs].sort())
              );
              let finalRate = matchedPresc ? matchedPresc.successRate : 30;
              if (b.assignedStaffId) {
                const stf = state.staff.find(x => x.id === b.assignedStaffId);
                finalRate += (stf?.skillLevel ?? 1) * 5;
              }
              const sev = b.beastSnapshot?.severity ?? "mild";
              const sevDebuff = { mild: 0, moderate: -5, severe: -10, critical: -15 }[sev] || 0;
              finalRate = Math.max(5, Math.min(98, finalRate + sevDebuff));
              result = Math.random() * 100 <= finalRate ? "success" : "fail";
            }
            return { ...b, treatmentProgress: Math.min(newProgress, b.treatmentTotal), result };
          });
          state.beds = newBeds;

          // 3. 新灵兽生成
          if (!dayPassed && newTime >= 8 && newTime < 21) {
            const chance = 0.25 + Math.min(0.3, state.currentDay * 0.015);
            if (newTime - state.lastBeastSpawn >= randomInt(1, 2) && Math.random() <= chance && state.waitingQueue.length < 6) {
              const nb = generateRandomBeast(state.currentDay, newTime, state.weather);
              state.waitingQueue = [...state.waitingQueue, nb];
              state.lastBeastSpawn = newTime;
              const breed = BREEDS.find(b => b.id === nb.breedId);
              get().addNotification("info", `新客人：${breed?.name || "灵兽"}·${nb.name} 前来就诊`);
            }
          }

          state.currentTime = dayPassed ? 8 : newTime;

          set(state);
          if (dayPassed) get()._dailySettlement();

          get()._updateQueueEmotions();
        }
      },
    }),
    {
      name: "beast-clinic-save",
      version: 2,
      migrate: (persistedState: unknown, version: number) => {
        const state = persistedState as Partial<GameState>;
        if (version < 2) {
          if (state.waitingQueue) {
            state.waitingQueue = state.waitingQueue.map(b => {
              if (!b.emotion) {
                const painFactor = DISEASE_PAIN_FACTORS[b.disease] || 10;
                const sevMult = { mild: 0.6, moderate: 1, severe: 1.4, critical: 1.8 }[b.severity] || 1;
                const weatherMod = WEATHER_EMOTION_MODIFIERS[state.weather || "sunny"] || 0;
                const baseValue = Math.max(0, Math.min(100, painFactor * sevMult + weatherMod + b.waitHours * 1.5));
                let level: EmotionLevel = "calm";
                if (baseValue >= 90) level = "furious";
                else if (baseValue >= 70) level = "irritated";
                else if (baseValue >= 45) level = "anxious";
                else if (baseValue >= 20) level = "restless";
                return {
                  ...b,
                  emotion: { level, value: Math.round(baseValue), painAmplified: false, lastAffectedBy: null },
                  isolated: false,
                  isolationTimeRemaining: 0,
                };
              }
              return b;
            });
          }
          if (!state.queueMood) {
            state.queueMood = {
              overallLevel: "calm",
              overallValue: 0,
              unrestIndex: 0,
              elementGroups: {},
            };
          }
          if (!state.stabilization) {
            state.stabilization = {
              patrol: {
                type: "patrol", active: false,
                duration: STABILIZATION_DATA.patrol.duration, remaining: 0,
                cooldown: STABILIZATION_DATA.patrol.cooldown, cooldownRemaining: 0,
              },
              calmingBell: {
                type: "calming_bell", active: false,
                duration: STABILIZATION_DATA.calming_bell.duration, remaining: 0,
                cooldown: STABILIZATION_DATA.calming_bell.cooldown, cooldownRemaining: 0,
              },
              isolationSlots: [],
              maxIsolationSlots: STABILIZATION_DATA.isolation.maxSlots,
            };
          }
        }
        return state;
      },
      merge: (persisted, current) => ({ ...current, ...(persisted as object) }),
      onRehydrateStorage: () => (state) => {
        if (state && state.waitingQueue.length === 0 && state.medicalRecords.length === 0) {
          setTimeout(() => state._spawnInitialBeasts(), 100);
        } else if (state) {
          setTimeout(() => state._recalcQueueMood(), 100);
        }
      },
    }
  )
);
