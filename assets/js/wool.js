/* 自动生成，请勿手改 —— 由 tools/sync_wool.mjs 写入，每 30 分钟由 GitHub Actions 同步。
 * 数据来源：资源雷达 https://radar.zichuanlan.top/ 公开只读接口 /api/items。
 * 页面读 window.WOOL_DATA；重载本脚本时派发 wool:update 事件。
 */
window.WOOL_DATA = {
  "schemaVersion": 1,
  "source": "https://radar.zichuanlan.top/",
  "sourceName": "资源雷达",
  "intervalMinutes": 30,
  "updatedAt": "2026-12-22T02:05:04.989Z",
  "items": [
    {
      "id": "273426",
      "title": "今日移动话费口令",
      "summary": "打开中国移动APP-下方点击“灵犀”-发送口令“数九待春来”",
      "url": "https://www.nodeseek.com/post-1146897-1",
      "tag": "有条件领",
      "obtain": "conditional",
      "source": "NodeSeek",
      "publishedAt": "2026-12-22T01:58:37.000Z"
    },
    {
      "id": "273265",
      "title": "Claude年终福利，2倍用量到1月4号+重置卡一张+实体贴纸",
      "summary": "在Claude Code里输入/letter就可以领取了。应该是只有订阅用户可以领？ 不过我这边贴纸的邮寄地点只能选择us 5 个帖子 - 5 位参与者 阅读完整话题",
      "url": "https://linux.do/t/topic/3404775",
      "tag": "有条件领",
      "obtain": "conditional",
      "source": "LINUX DO 福利",
      "publishedAt": "2026-12-22T01:33:16.000Z"
    },
    {
      "id": "272130",
      "title": "Epic 十五天连送进行到第五款：这波\"白嫖\"，值得真打开的可能就两款",
      "summary": "Epic 十五天连送进行到第五款：这波\"白嫖\"，值得真打开的可能就两款十二月的固定节目又来了。Steam 冬促还在打折，Epic 这边照例开启年底\"送送送\"模式，今年直接排了一档\"15 连送\"：每天零点上线一款免费游戏…",
      "url": "https://post.smzdm.com/p/aggo7x5m",
      "tag": "直接白嫖",
      "obtain": "free",
      "source": "什么值得买",
      "publishedAt": "2026-12-22T01:31:00.000Z"
    },
    {
      "id": "273036",
      "title": "epic15连免费送,第六款:我在地府打麻将,想学麻将的可以试试",
      "summary": "epic15连免费送,第六款:我在地府打麻将,想学麻将的可以试试",
      "url": "https://t.me/s/nodeseekc/1093841",
      "tag": "直接白嫖",
      "obtain": "free",
      "source": "TG 极客好价",
      "publishedAt": "2026-12-22T00:41:56.000Z"
    },
    {
      "id": "273027",
      "title": "Claude 发圣诞礼物了",
      "summary": "Claude 发圣诞礼物了",
      "url": "https://t.me/s/nodeseekc/1093833",
      "tag": "直接白嫖",
      "obtain": "free",
      "source": "TG 极客好价",
      "publishedAt": "2026-12-22T00:36:36.000Z"
    }
  ]
};
if (typeof window.dispatchEvent === "function" && typeof window.CustomEvent === "function") {
  try { window.dispatchEvent(new window.CustomEvent("wool:update", { detail: window.WOOL_DATA })); } catch (e) {}
}
