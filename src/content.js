export const componentInfo = {
  A: {
    number: '02', kicker: 'CORE LAYER / A', title: '散热铝盘 A',
    material: '铝制部件（具体牌号未提供）', materialStatus: '名称可确认',
    description: '铝盘位于待测材料下方，是稳态平板法中的散热端。稳态时接收由 B 传来的热量；取下加热盘后，可观察它的自然冷却过程。',
    facts: ['热学特征：常见金属良导体', '实验角色：接收 B 传来的热量', '关注数据：T₂ 附近的自然冷却速率'],
  },
  B: {
    number: '03', kicker: 'CORE LAYER / B', title: '待测材料 B',
    material: '待测非良导体样品（具体材质待填写）', materialStatus: '样品信息待补',
    description: '样品夹在恒温加热盘 C 与散热铝盘 A 之间，是本实验要测量热导率的对象。热量沿样品厚度方向由热端传向冷端。',
    facts: ['材质 / 牌号：请按实际试样记录', '几何参数：厚度 hB、半径 RB', '温差：稳态时记录两侧温度 T₁、T₂'],
  },
  C: {
    number: '04', kicker: 'CORE LAYER / C', title: '恒温加热盘 C',
    material: '加热盘基材未由现有资料确认', materialStatus: '材质待确认',
    description: '恒温加热盘位于材料上方，作为实验的热端。实验示意要求 C 的底面与 B 的上表面紧密接触，以建立稳定温差。',
    facts: ['实验角色：提供热端温度 T₁', '接触关系：C 底面贴合 B 上表面', '材料组成：需以实机铭牌或说明书确认'],
  },
  instrument: {
    number: '01', kicker: 'INSTRUMENT', title: 'YJ-RZ-4A 热学综合实验仪',
    description: '模型依据实物照片概括了上方圆柱装置、黑色支撑架和灰色控制箱。旋钮、按键与接口细节按照片可辨识范围呈现。',
  },
  temperature: {
    number: '05', kicker: 'TEMPERATURE', title: '温度显示与传感器',
    description: '实物面板左侧标有温度单位 ℃。本页面数字仅用于演示界面响应，未连接传感器，也不代表实测温度。',
  },
  timer: {
    number: '06', kicker: 'TIME', title: '计时显示',
    description: '实物面板右侧标有时间单位 s。可用下方启动、暂停和复位按钮体验计时状态变化。',
  },
  'panel-control': {
    number: '07', kicker: 'PANEL CONTROL', title: '面板操作区',
    description: '照片中可辨认出旋钮和不同颜色的按键。本模型不为照片中无法确认的实体按钮补写名称；温度调节和计时操作请使用下方教学控制区。',
  },
  'panel-connector': {
    number: '08', kicker: 'CONNECTION AREA', title: '接口区域',
    description: '照片下方可见接线位置。由于接口标识不够清晰，这里只作外形展示，不推断插孔名称或接线定义。',
  },
  support: {
    number: '09', kicker: 'SUPPORT', title: '黑色支撑架',
    description: '实物照片中支撑架位于圆柱实验装置与控制箱之间。本模型按可见外形进行近似展示。',
  },
};

export const defaultInfo = componentInfo.instrument;
