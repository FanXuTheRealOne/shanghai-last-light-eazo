export const WORLD_BOUNDS = {
  minX: -92,
  maxX: 92,
  minZ: -82,
  maxZ: 82,
};

export const BRIDGE = Object.freeze({
  riverMinX: -12,
  riverMaxX: 12,
  centerZ: -4,
  deckDepth: 5.4,
  safeInset: 0.15,
});

export const PLAYER_START = Object.freeze({
  position: Object.freeze([-18, 1.62, -4]),
  yaw: Math.PI / 2,
  pitch: 0.14,
});

export const LANDMARKS = [
  { id: "oriental-pearl", label: "东方明珠", position: [30, 0, -18], height: 48 },
  { id: "shanghai-tower", label: "上海中心", position: [59, 0, 9], height: 62 },
  { id: "jin-mao", label: "金茂大厦", position: [49, 0, 17], height: 45 },
  { id: "swfc", label: "上海环球金融中心", position: [50, 0, -4], height: 50 },
  { id: "bund", label: "外滩建筑群", position: [-35, 0, -8], height: 16 },
  { id: "customs-house", label: "海关大楼", position: [-48, 0, 10], height: 24 },
];

export const SIGNAL_RELAYS = [
  {
    id: "relay-pearl",
    label: "明珠广场中继站",
    position: [24, 0, -27],
    frequency: "87.3 MHz",
  },
  {
    id: "relay-river",
    label: "滨江步道中继站",
    position: [18, 0, 22],
    frequency: "101.9 MHz",
  },
  {
    id: "relay-tower",
    label: "上海中心中继站",
    position: [66, 0, 5],
    frequency: "121.5 MHz",
  },
];

export const NPCS = [
  {
    id: "chen-auntie",
    label: "陈阿姨",
    role: "便利店店员",
    skin: "ochre",
    route: [[-61, -18], [-54, -18], [-54, -10], [-61, -10]],
    dialogue: ["收音机只在靠近红色中继站时有声音。", "江对岸还有人在走，但他们从不抬头。", "我把最后一节电池留在南京东路牌楼下了。"],
  },
  {
    id: "lin-engineer",
    label: "林工",
    role: "通信工程师",
    skin: "blue",
    route: [[19, -27], [25, -27], [28, -21], [21, -20]],
    dialogue: ["用短波收音机对准中继站，再按 E。", "三座站全亮后，上海中心会发出最后一次广播。", "别相信江面上倒着走的灯。"],
  },
  {
    id: "zhao-nurse",
    label: "赵护士",
    role: "临时救护员",
    skin: "white",
    route: [[17, 30], [26, 30], [27, 37], [18, 36]],
    dialogue: ["口粮能让你在这片沉寂里喘口气。", "地铁口的人在黄昏停住之前就消失了。", "我听见海关钟楼敲了第十四下。"],
  },
  {
    id: "wu-guard",
    label: "吴保安",
    role: "陆家嘴巡守",
    skin: "navy",
    route: [[36, -4], [43, -4], [43, 3], [35, 3]],
    dialogue: ["环球金融中心的开口里，有东西挡住了太阳。", "手持指南针时，最近的线索会回应你。", "别靠近没有脚步声的人。"],
  },
  {
    id: "qian-student",
    label: "钱同学",
    role: "失联学生",
    skin: "green",
    route: [[-37, 23], [-44, 23], [-44, 30], [-37, 30]],
    dialogue: ["我在二号线末班车里看见了自己的倒影，它晚了一秒。", "地图会标出还没读过的报纸。", "桥是安全的，水不是。"],
  },
  {
    id: "sun-courier",
    label: "孙师傅",
    role: "快递员",
    skin: "orange",
    route: [[-27, -31], [-20, -31], [-20, -23], [-27, -23]],
    dialogue: ["信号弹能让附近的人朝你靠拢。", "最后一批包裹全写着同一个收件人。", "名字是：上海。"],
  },
  {
    id: "he-photographer",
    label: "何记者",
    role: "摄影记者",
    skin: "gray",
    route: [[14, 8], [21, 8], [21, 15], [14, 15]],
    dialogue: ["四座塔的灯按同一个节奏闪烁。", "东方明珠的第三颗球里还有电。", "报纸的日期都一样，只有油墨越来越新。"],
  },
  {
    id: "luo-mechanic",
    label: "罗师傅",
    role: "公交修理工",
    skin: "brown",
    route: [[20, 20], [27, 20], [27, 26], [20, 26]],
    dialogue: ["那辆公交没有油，却每天黄昏自己挪半米。", "电池只够给火把和收音机轮流用。", "听见广播里的自己时，马上关机。"],
  },
  {
    id: "shen-clerk",
    label: "沈科员",
    role: "应急办记录员",
    skin: "red",
    route: [[51, 22], [58, 22], [58, 29], [51, 29]],
    dialogue: ["疏散令不是我们发的。", "最后一枚公章丢在了上海中心脚下。", "中继站完成后，不要立刻看天空。"],
  },
  {
    id: "ai-grandpa",
    label: "艾伯伯",
    role: "外滩钟表匠",
    skin: "purple",
    route: [[-48, 7], [-42, 7], [-42, 14], [-48, 14]],
    dialogue: ["钟楼没坏，是时间不肯往前走。", "指南针指的不是北，是下一件还记得你的东西。", "黄昏结束时，上海可能也会一起结束。"],
  },
];

export const CLUES = [
  {
    id: "paper-01",
    kind: "报纸",
    position: [-56, 1, -32],
    kicker: "《申城晚报》· 号外",
    title: "黄昏没有结束",
    date: "2037年10月17日 18:42",
    body: "气象台确认，太阳已在地平线上停留四小时。专家称这不是日食。市民被要求留在室内，关闭所有朝西的窗户。",
  },
  {
    id: "metro-02",
    kind: "地铁告示",
    position: [-42, 1, 28],
    kicker: "上海地铁紧急通告",
    title: "全线停止运营",
    date: "2037年10月17日 20:10",
    body: "因不明电磁干扰，所有列车已失去调度信号。请勿进入隧道。最后一班二号线列车未能抵达陆家嘴站。",
  },
  {
    id: "radio-03",
    kind: "录音带",
    position: [-20, 1, -4],
    kicker: "FM 105.7 录音",
    title: "不要回答江上的呼叫",
    date: "2037年10月17日 21:03",
    body: "江面出现了第二组灯光，它们逆流移动，却没有船体。任何听见自己名字的人都不要回应。重复，不要回应。",
  },
  {
    id: "paper-04",
    kind: "报纸",
    position: [17, 1, 36],
    kicker: "浦东观察·最终版",
    title: "城市通讯彻底中断",
    date: "2037年10月17日 22:26",
    body: "手机、卫星和有线网络同时失效。外滩钟声在没有供电的情况下连续敲响十三次，随后整座城市陷入静默。",
  },
  {
    id: "notice-05",
    kind: "疏散令",
    position: [32, 1, -26],
    kicker: "静安应急指挥部",
    title: "撤离点改至陆家嘴",
    date: "2037年10月17日 23:40",
    body: "原避难区域已经失联。幸存者请沿黄浦江向东移动，不要进入没有影子的建筑，不要跟随远处的人形。",
  },
  {
    id: "radio-06",
    kind: "录音带",
    position: [54, 1, 12],
    kicker: "东方明珠维护频道",
    title: "最后的值班员",
    date: "2037年10月18日 00:11",
    body: "塔下没有人。整座城市像在等一句话。我看见上海中心顶部亮起红灯，可供电系统两小时前就停了。",
  },
  {
    id: "signal-07",
    kind: "未知信号",
    position: [44, 1, -4],
    kicker: "来源：上海中心",
    title: "余晖协议",
    date: "时间戳损坏",
    body: "如果你听见这段广播，说明城市仍记得你。黄昏不是天象，而是一扇门。它已经借上海的灯光学会了如何打开。",
  },
];
