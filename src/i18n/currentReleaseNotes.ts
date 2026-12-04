import type { AppLocale } from "./locale";

export const CURRENT_RELEASE_ID = "2026-12-04-v1.3.17";

/** Keep the menu summary small; historical notes stay behind the dialog. */
export function getCurrentReleaseNotes(locale: AppLocale) {
  const en = locale === "en";
  return {
    id: CURRENT_RELEASE_ID,
    date: en ? "December 4, 2026" : "2026年12月4日",
    version: "1.3.17",
    title: en ? "Factory Statistics, Offline Settlement, and Construction" : "工厂统计、离线结算与建造更新",
    summary: en ? "Corrects multi-output production rates, improves short offline settlements, and adds build categories and optional mouse-wheel zoom." : "修正多产物统计，改进短时离线结算，并新增建造分类和滚轮缩放选项。",
    items: [
      { id: "v1317-statistics", title: en ? "Accurate rates for each item" : "按物料核对产量",
        description: en ? "Statistics show separate rates for each input and output. Macro idle shows the White Matrix rate measured in the last settlement window." : "生产统计按各项原料和产物分别计量。宏观挂机显示上一轮实际结算的白矩阵速率。" },
      { id: "v1317-settlement", title: en ? "Short offline settlements and cloud saves" : "短时离线结算与云档修复",
        description: en ? "Small factories can settle short offline periods precisely when fuel or stored power runs out. Cloud saves also handle a text encoding issue in older browsers." : "小工厂在短时离线遇到燃料或蓄电不足时，可自动走精确结算。同时修复旧浏览器的一种云档编码校验问题。" },
      { id: "v1317-construction", title: en ? "Build categories and quantum supply" : "建造分类与量子取料",
        description: en ? "Browse the construction catalog by category and set construction centers to draw materials only from quantum storage. Infinite resources are easier to find in Settings." : "建造目录可按类别浏览，建筑制造中心可选择只从量子仓库取料。设置首页显示无限资源入口和当前状态。" },
    ],
  } as const;
}
