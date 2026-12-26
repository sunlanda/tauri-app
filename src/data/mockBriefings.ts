/**
 * 本地 Mock 早报数据（阶段一）。
 * 内容为演示用的虚构示例，不代表真实新闻；阶段二接入爬虫 + 大模型摘要后由后端写入 SQLite，
 * 这里只作为"首次启动的种子数据"和"今日早报未生成时的兜底"。
 */
import type { Briefing, NewsItem } from "../types";
import { hashString } from "../lib/text";

interface RawItem {
  title: string;
  content: string;
  category: string;
  source: string;
  publishedAt: string;
  tags: string[];
}

interface RawBriefing {
  date: string;
  title: string;
  summary: string;
  items: RawItem[];
}

const RAW_BRIEFINGS: RawBriefing[] = [
  {
    date: "2026-12-26",
    title: "推理模型集体“慢思考”，端侧 AI 加速上车",
    summary:
      "今日 10 条：新一代推理模型转向长任务能力比拼、端侧大模型加速进入手机与座舱、海外 AI 编程工具改按结果计费，以及国产算力与 AI 眼镜的新进展。",
    items: [
      {
        title: "推理模型集体转向“慢思考”，长任务准确率成新赛点",
        content:
          "多家国内外头部模型团队本周集中更新了推理模型，重点不再是刷榜单，而是让模型在复杂任务上想得更久、答得更准。业内普遍认为，大模型竞争的核心指标正在从参数规模转向长链条任务的稳定完成率。",
        category: "大模型",
        source: "机器之心",
        publishedAt: "07:05",
        tags: ["推理模型", "长任务"],
      },
      {
        title: "国产大模型加速进入手机与汽车座舱，端侧推理成关键词",
        content:
          "多家手机厂商和车企本月公布了端侧大模型的新进展，离线问答、会议纪要和车控语音成为最先规模化的场景。供应链人士表示，端侧模型的竞争焦点正从能不能跑，转向功耗和时延能不能被接受。",
        category: "国内科技",
        source: "晚点 LatePost",
        publishedAt: "07:10",
        tags: ["端侧模型", "智能座舱", "手机"],
      },
      {
        title: "海外 AI 编程工具开启“按结果计费”，开发者按省下的时间买单",
        content:
          "几家主流 AI 编程工具开始尝试按任务完成量而非席位收费，企业客户可以根据实际合并的代码变更结算。分析认为，这标志着 AI 编程从辅助补全走向交付结果，定价模式还会继续分化。",
        category: "海外动态",
        source: "The Information",
        publishedAt: "07:18",
        tags: ["AI编程", "商业模式"],
      },
      {
        title: "国产 AI 芯片新一代产品进入送样阶段，互联能力成比拼重点",
        content:
          "多家国产 AI 芯片厂商的新一代推理芯片已开始向客户送样，单卡算力之外，多卡互联带宽和软件栈迁移成本成为客户最关心的问题。有服务器厂商透露，明年一季度将有一批基于国产芯片的大模型一体机集中交付。",
        category: "芯片算力",
        source: "财联社",
        publishedAt: "07:25",
        tags: ["AI芯片", "国产算力"],
      },
      {
        title: "AI 智能眼镜进入“百镜大战”，实时翻译与提词成杀手级场景",
        content:
          "随着新一代轻量级 AI 眼镜陆续发布，实时翻译、演讲提词和第一视角记录成为体验店里最常被询问的功能。渠道人士称，眼镜类产品的换机周期明显短于耳机，但续航和佩戴舒适度仍是退货的主要原因。",
        category: "AI 应用",
        source: "36氪",
        publishedAt: "07:32",
        tags: ["AI眼镜", "可穿戴"],
      },
      {
        title: "开源模型社区周榜洗牌，小尺寸模型在端侧任务上表现亮眼",
        content:
          "最新一周的开源模型榜单出现明显变化，多个百亿参数以内的新模型在代码生成和工具调用上超过了部分上一代闭源大模型。开发者表示，小模型配合检索与工作流编排，已经能覆盖不少企业内部场景。",
        category: "大模型",
        source: "量子位",
        publishedAt: "07:40",
        tags: ["开源模型", "端侧"],
      },
      {
        title: "海外云厂商上调 AI 资本开支指引，数据中心电力成硬约束",
        content:
          "两家美国云厂商在最新季度沟通中上调了明年的 AI 基础设施支出，同时坦言电力接入和先进封装产能是交付节奏的最大变量。部分项目已开始采用燃气发电和储能方案来缓解并网压力。",
        category: "海外动态",
        source: "路透社",
        publishedAt: "07:48",
        tags: ["数据中心", "电力", "资本开支"],
      },
      {
        title: "大厂 AI 助手月活竞争白热化，办公与学习场景成主战场",
        content:
          "第三方机构统计显示，国内主要 AI 助手应用的月活继续向头部集中，办公文档、学习答疑和出行规划成为使用时长最高的三类场景。厂商之间的竞争正从模型能力延伸到入口和生态。",
        category: "国内科技",
        source: "IT之家",
        publishedAt: "07:55",
        tags: ["AI助手", "月活"],
      },
      {
        title: "多地出台算力券与语料补贴细则，降低中小企业用 AI 门槛",
        content:
          "近期多个省市发布了面向中小企业的算力券和高质量语料补贴细则，单个企业年度补贴额度最高可达数百万元。业界认为，补贴将从买算力逐步转向买服务，更看重实际落地效果。",
        category: "政策资本",
        source: "第一财经",
        publishedAt: "08:02",
        tags: ["政策", "算力券"],
      },
      {
        title: "AI Agent 开始接管日程与邮件，可靠性评估成新课题",
        content:
          "越来越多办公类 AI 产品开始让智能体直接处理日程安排、邮件回复和会议纪要，但误操作带来的风险也随之显现。多家厂商正在引入人工确认节点和操作回放机制，以提升用户信任。",
        category: "AI 应用",
        source: "极客公园",
        publishedAt: "08:10",
        tags: ["AI Agent", "办公"],
      },
    ],
  },
  {
    date: "2026-12-25",
    title: "AI 编程进入“按结果计费”时代，国产芯片再迎扩产",
    summary:
      "今日 10 条：国内外 AI 编程商业化提速、国产存储与先进封装扩产、大模型 API 价格战趋缓，以及 AI 医疗与教育的新落地。",
    items: [
      {
        title: "大模型 API 价格战明显降温，厂商转向推理效率与稳定性",
        content:
          "在经历一年多的降价潮后，主要大模型厂商近期没有跟进新一轮降价，而是把宣传重点放在推理速度、稳定性和长上下文成本上。多家厂商透露，单纯降价对客户留存的作用正在减弱。",
        category: "大模型",
        source: "晚点 LatePost",
        publishedAt: "07:02",
        tags: ["API", "价格"],
      },
      {
        title: "国产存储与先进封装产线扩产，高带宽内存配套受关注",
        content:
          "国内多家存储与封测企业公布了明年的扩产计划，围绕高带宽内存和先进封装的配套投资成为重点。设备厂商表示，相关产线订单的排期已经延伸到明年下半年。",
        category: "芯片算力",
        source: "财联社",
        publishedAt: "07:09",
        tags: ["存储", "先进封装"],
      },
      {
        title: "海外大模型厂商签下多个企业级大单，重点押注长任务智能体",
        content:
          "海外大模型厂商与金融、法律等行业客户签下多年期合同，核心场景集中在合同审查、长文档分析和复杂流程自动化。客户方普遍要求厂商提供可追溯的推理过程和稳定的服务水平协议。",
        category: "海外动态",
        source: "The Information",
        publishedAt: "07:16",
        tags: ["企业服务", "智能体"],
      },
      {
        title: "头部互联网公司调整组织架构，AI 业务与核心产品线合并",
        content:
          "一家头部互联网公司宣布将 AI 实验室与产品线团队合并，要求模型研发直接对接业务指标。内部人士称，此次调整意在缩短从模型能力到产品功能的转化链路。",
        category: "国内科技",
        source: "36氪",
        publishedAt: "07:23",
        tags: ["组织调整", "大厂"],
      },
      {
        title: "AI 辅助诊疗进入更多基层医院，影像筛查是最常见场景",
        content:
          "多家医院试点引入 AI 辅助诊断系统，用于肺结节、眼底病变等影像筛查，基层医生的阅片效率明显提升。专家提醒，辅助诊断的结果仍需医生复核，数据质量和责任边界是推广的关键。",
        category: "AI 应用",
        source: "健康时报",
        publishedAt: "07:30",
        tags: ["AI医疗", "影像筛查"],
      },
      {
        title: "多模态模型开始支持实时视频理解，延迟进入百毫秒级",
        content:
          "新一代多模态模型在视频通话和直播场景中实现了接近实时的画面理解，可以边看边回答和提醒。业内认为，实时多模态会先在对时延敏感的教育、客服和陪伴类产品中落地。",
        category: "大模型",
        source: "量子位",
        publishedAt: "07:37",
        tags: ["多模态", "实时交互"],
      },
      {
        title: "欧洲 AI 法案配套细则落地，基础模型厂商需披露训练数据摘要",
        content:
          "欧盟公布了 AI 法案的首批配套细则，要求基础模型提供方披露训练数据的类型与来源摘要，并说明系统性风险评估方法。多家科技公司表示将配合合规，但希望执行口径保持统一。",
        category: "海外动态",
        source: "路透社",
        publishedAt: "07:44",
        tags: ["AI监管", "欧盟"],
      },
      {
        title: "机器人公司扎堆发布人形新品，工业场景先行落地",
        content:
          "多家机器人企业在本月发布了新一代人形机器人，演示重点从走路和搬运转向分拣、质检等真实工位任务。投资人表示，行业关注点正从硬件参数转向单台设备的实际工作时长和回本周期。",
        category: "国内科技",
        source: "极客公园",
        publishedAt: "07:51",
        tags: ["人形机器人", "工业"],
      },
      {
        title: "AI 基金密集设立，早期项目融资回暖",
        content:
          "近一个月内多只聚焦 AI 应用的产业基金完成设立或首关，投向集中在智能体、AI 硬件和行业模型。多位投资人表示，相比去年，今年更看重有真实收入的团队。",
        category: "政策资本",
        source: "第一财经",
        publishedAt: "07:58",
        tags: ["投融资", "基金"],
      },
      {
        title: "AI 家教产品进入寒假档，错题讲解与口语陪练最受欢迎",
        content:
          "随着寒假临近，多款 AI 学习产品上线了新功能，错题讲解、作文批改和英语口语陪练成为主打。家长对是否直接用 AI 写作业仍存顾虑，产品方通过过程回放来争取信任。",
        category: "AI 应用",
        source: "中国教育报",
        publishedAt: "08:05",
        tags: ["AI教育", "学习"],
      },
    ],
  },
  {
    date: "2026-12-24",
    title: "多模态模型卷向实时交互，AI 眼镜站上风口",
    summary:
      "今日 10 条：实时多模态成为大模型新战场、AI 眼镜销量走高、智能体安全评估受重视，以及数据中心与能源的博弈。",
    items: [
      {
        title: "实时多模态成新战场，语音、视觉与文本走向统一",
        content:
          "头部模型团队相继发布支持语音、图像和视频统一输入的新版本，强调可打断的对话和连续视觉理解。业内认为，统一的实时交互能力将重新定义人与设备的交互方式。",
        category: "大模型",
        source: "机器之心",
        publishedAt: "07:04",
        tags: ["多模态", "语音"],
      },
      {
        title: "AI 眼镜销量走高，供应链加单备货春节档",
        content:
          "多家光学与整机代工企业透露，AI 眼镜的订单量较上季度明显增长，厂商正在为春节前后的销售旺季备货。重量、续航和拍摄隐私提示是这一代产品改进的重点。",
        category: "国内科技",
        source: "36氪",
        publishedAt: "07:11",
        tags: ["AI眼镜", "供应链"],
      },
      {
        title: "美国科技巨头成立 AI 安全联盟，共享模型红队测试方法",
        content:
          "多家美国科技公司宣布成立面向 AI 安全的行业联盟，将共享红队测试工具和最佳实践，重点覆盖生物、网络与自主复制等风险。联盟表示，不涉及企业间的模型参数或商业数据交换。",
        category: "海外动态",
        source: "The Verge",
        publishedAt: "07:18",
        tags: ["AI安全", "行业联盟"],
      },
      {
        title: "推理需求带动液冷服务器订单增长，行业渗透率提升",
        content:
          "随着单机柜功率持续攀升，液冷方案在新建智算中心中的占比进一步提高，国内服务器厂商相关订单同比增长。产业链人士称，冷板式和浸没式将长期并存，标准化是降本关键。",
        category: "芯片算力",
        source: "财联社",
        publishedAt: "07:25",
        tags: ["液冷", "数据中心"],
      },
      {
        title: "模型上下文窗口继续拉长，但企业更关心“用得准”",
        content:
          "多家厂商将上下文窗口扩展到百万 token 级别，可一次处理整本手册或整套代码库。企业客户反馈，长上下文之外，他们更关心检索准确率、单位 token 成本和敏感信息保护。",
        category: "大模型",
        source: "量子位",
        publishedAt: "07:32",
        tags: ["长上下文", "企业"],
      },
      {
        title: "车企加快自研大模型上车，语音助手升级为“整车智能体”",
        content:
          "多家车企宣布在新车型上搭载自研的端云协同大模型，语音助手可以联动空调、导航和座椅，并支持多轮连续指令。业内认为，智能座舱正在成为车企差异化竞争的前排阵地。",
        category: "国内科技",
        source: "晚点 LatePost",
        publishedAt: "07:39",
        tags: ["智能座舱", "车企"],
      },
      {
        title: "AI 客服升级为智能体，可跨系统查单并直接办理退换",
        content:
          "新一代 AI 客服不再只做问答，而是能调用订单、物流和售后系统完成查单、改地址和退换货。厂商强调，高风险操作仍保留人工确认和全程留痕，以控制误操作带来的损失。",
        category: "AI 应用",
        source: "极客公园",
        publishedAt: "07:46",
        tags: ["AI客服", "智能体"],
      },
      {
        title: "云计算三巨头争夺 AI 推理市场份额，推出低延迟区域部署",
        content:
          "海外云厂商在多个区域新增专门面向推理的算力节点，主打低延迟和按需计费。分析师指出，推理价格和响应速度正在成为企业选择云平台的关键因素。",
        category: "海外动态",
        source: "TechCrunch",
        publishedAt: "07:53",
        tags: ["云计算", "推理"],
      },
      {
        title: "数据要素市场建设提速，高质量语料交易平台上线",
        content:
          "多地数据交易所上线面向大模型训练的高质量语料专区，提供版权登记、质量评估和合规审查服务。业内期待语料交易规则进一步明确，以减少企业获取合规数据的成本。",
        category: "政策资本",
        source: "第一财经",
        publishedAt: "08:00",
        tags: ["数据要素", "语料"],
      },
      {
        title: "AI 音乐与配音工具引发版权讨论，平台上线授权标识",
        content:
          "AI 音乐生成和声音克隆工具的普及让版权问题再次成为焦点，多家内容平台上线了 AI 生成内容标识和授权声明功能。创作者呼吁明确声音与风格的可保护边界。",
        category: "AI 应用",
        source: "澎湃新闻",
        publishedAt: "08:07",
        tags: ["AIGC", "版权"],
      },
    ],
  },
  {
    date: "2026-12-23",
    title: "智能体开始接管办公桌，算力基建持续升温",
    summary:
      "今日 10 条：办公智能体成为大厂新方向、智算中心建设提速、开源社区活跃度创新高，以及 AI 硬件的新形态。",
    items: [
      {
        title: "办公智能体成新方向，能自动拆解任务并调用内部系统",
        content:
          "多家办公软件厂商发布了可自动拆解任务的智能体，能从一句话需求出发完成文档起草、数据整理和审批发起。厂商表示，接下来比拼的是权限管理和任务执行的可靠性。",
        category: "大模型",
        source: "36氪",
        publishedAt: "07:03",
        tags: ["办公智能体", "AI办公"],
      },
      {
        title: "智算中心建设提速，多地规划新增算力规模",
        content:
          "多个省市发布了新一年的智算中心建设规划，新增算力规模继续扩大，同时强调提高上架率和利用率。业内人士指出，算力园区正从重建设转向重运营。",
        category: "国内科技",
        source: "财联社",
        publishedAt: "07:10",
        tags: ["智算中心", "新基建"],
      },
      {
        title: "海外 AI 厂商加码企业知识库，搜索与问答深度融合",
        content:
          "海外 AI 厂商持续加码企业知识库产品，将企业搜索、问答和文档协作打通，支持接入网盘、代码仓库和工单系统。企业客户最关注的仍是数据权限和准确引用。",
        category: "海外动态",
        source: "The Information",
        publishedAt: "07:17",
        tags: ["知识库", "企业AI"],
      },
      {
        title: "开源社区年度活跃度创新高，中文模型贡献增长明显",
        content:
          "开源模型社区数据显示，过去一年的模型下载量和开发者贡献均创新高，中文社区贡献的微调模型和工具链增长显著。多位维护者表示，开源模型与闭源模型的差距在快速缩小。",
        category: "大模型",
        source: "量子位",
        publishedAt: "07:24",
        tags: ["开源", "社区"],
      },
      {
        title: "国产 GPU 软件生态持续完善，主流框架适配加快",
        content:
          "多家国产 GPU 厂商宣布完成对主流训练和推理框架新版本的适配，并开源了算子库和迁移工具。开发者反馈，迁移成本已明显下降，但调试工具仍需完善。",
        category: "芯片算力",
        source: "IT之家",
        publishedAt: "07:31",
        tags: ["GPU", "软件生态"],
      },
      {
        title: "AI 硬件新形态涌现，录音卡片与随身翻译机走红",
        content:
          "除了眼镜和耳机，录音卡片、随身翻译机等轻量 AI 硬件近期在社交平台走红，主打一键录音、自动纪要和多语种翻译。业内认为，这类产品的门槛在于与手机生态的协同。",
        category: "AI 应用",
        source: "极客公园",
        publishedAt: "07:38",
        tags: ["AI硬件", "录音"],
      },
      {
        title: "电商平台上线 AI 导购助手，按场景推荐商品和搭配",
        content:
          "多家电商平台推出 AI 导购助手，可以根据用户描述的使用场景推荐商品并生成对比清单。平台数据显示，使用导购助手的用户下单转化率高于传统搜索方式。",
        category: "国内科技",
        source: "晚点 LatePost",
        publishedAt: "07:45",
        tags: ["AI电商", "导购"],
      },
      {
        title: "海外车企与 AI 公司合作开发自动驾驶端到端模型",
        content:
          "一家海外车企宣布与 AI 公司联合研发端到端自动驾驶模型，计划在下一代车型上量产落地。双方表示，新架构将减少规则代码，但对数据和仿真验证提出了更高要求。",
        category: "海外动态",
        source: "路透社",
        publishedAt: "07:52",
        tags: ["自动驾驶", "端到端"],
      },
      {
        title: "人工智能标准化建设加快推进，多项国家标准立项",
        content:
          "国内多项人工智能国家标准完成立项，覆盖大模型评测、数据标注和风险管理等方向。标准化组织表示，将推动评测结果互认，降低企业合规和采购成本。",
        category: "政策资本",
        source: "新华社",
        publishedAt: "07:59",
        tags: ["标准", "大模型评测"],
      },
      {
        title: "AI 招聘筛选效率提升，但算法公平性受关注",
        content:
          "多家招聘平台引入大模型筛选简历和初步面试，企业反馈筛选效率提升明显。学界与求职者则关注算法是否带来隐性偏见，平台方表示已引入人工复议和结果解释。",
        category: "AI 应用",
        source: "中国青年报",
        publishedAt: "08:06",
        tags: ["AI招聘", "公平"],
      },
    ],
  },
  {
    date: "2026-12-22",
    title: "开源大模型再提速，AI 监管规则加速落地",
    summary:
      "今日 10 条：开源模型能力再上台阶、全球 AI 治理规则加速落地、智能穿戴与 AI 搜索持续升温，以及半导体设备出口新动向。",
    items: [
      {
        title: "开源大模型再提速，代码与数学能力逼近闭源旗舰",
        content:
          "最新发布的开源大模型在代码和数学推理基准上继续刷新成绩，部分指标已经逼近闭源旗舰模型。社区开发者表示，开源模型的迭代周期已经从按年缩短到按季度。",
        category: "大模型",
        source: "机器之心",
        publishedAt: "07:05",
        tags: ["开源模型", "推理"],
      },
      {
        title: "全球 AI 治理规则加速落地，多国同步推进立法",
        content:
          "多个国家和地区在近期推进了人工智能相关立法或监管指引，覆盖模型透明度、深度合成标识和高风险应用审查。业内认为，跨国企业的合规成本将上升，但规则逐步清晰有利于长期投入。",
        category: "政策资本",
        source: "新华社",
        publishedAt: "07:12",
        tags: ["AI治理", "立法"],
      },
      {
        title: "AI 搜索用户规模持续增长，传统搜索加速改版",
        content:
          "多家搜索产品的 AI 摘要和追问功能使用率持续上升，传统搜索框正在向对话式入口演进。行业人士表示，内容版权与结果可信度是 AI 搜索必须跨过的两道门槛。",
        category: "国内科技",
        source: "晚点 LatePost",
        publishedAt: "07:19",
        tags: ["AI搜索", "产品"],
      },
      {
        title: "半导体设备出口新规引关注，产业链积极评估影响",
        content:
          "海外新一轮半导体设备出口管制措施引发产业链关注，多家企业表示正在评估对供应链和交付计划的影响。分析师认为，国产设备与零部件的验证导入有望进一步加快。",
        category: "海外动态",
        source: "路透社",
        publishedAt: "07:26",
        tags: ["半导体", "出口管制"],
      },
      {
        title: "边缘 AI 芯片竞争加剧，低功耗成为关键卖点",
        content:
          "多家芯片厂商推出了面向摄像头、机器人和可穿戴设备的边缘 AI 芯片，主打毫瓦级待机功耗和本地推理能力。客户选型时更看重工具链成熟度以及能否长期稳定供货。",
        category: "芯片算力",
        source: "财联社",
        publishedAt: "07:33",
        tags: ["边缘计算", "芯片"],
      },
      {
        title: "短视频平台上线 AI 剪辑与数字人直播工具，创作者门槛再降",
        content:
          "多家短视频平台推出了 AI 剪辑、脚本生成和数字人直播工具，单人即可完成一场直播的筹备与出镜。平台同时加强了 AI 生成内容的标识和审核。",
        category: "AI 应用",
        source: "极客公园",
        publishedAt: "07:40",
        tags: ["AIGC", "短视频"],
      },
      {
        title: "模型评估体系受重视，行业呼吁公开评测方法细节",
        content:
          "随着模型能力趋同，评测体系的公信力受到更多关注，多家机构呼吁公开评测数据构成和打分细节。专家指出，单一榜单已经难以反映模型在真实业务中的表现。",
        category: "大模型",
        source: "量子位",
        publishedAt: "07:47",
        tags: ["模型评测", "基准"],
      },
      {
        title: "运营商加快算力网络建设，推出面向中小企业的推理服务",
        content:
          "多家电信运营商发布了面向中小企业的推理算力服务，按调用量计费，并提供模型托管和运维支持。运营商希望借此把闲置的算力资源转化为可持续的服务收入。",
        category: "国内科技",
        source: "第一财经",
        publishedAt: "07:54",
        tags: ["算力网络", "运营商"],
      },
      {
        title: "AI 芯片初创公司融资升温，推理芯片赛道最热",
        content:
          "海外多家 AI 芯片初创公司在近期完成新一轮融资，资金主要投向面向推理场景的专用芯片。投资机构认为，推理成本占企业 AI 支出的大头，专用芯片仍有突围空间。",
        category: "海外动态",
        source: "TechCrunch",
        publishedAt: "08:01",
        tags: ["芯片初创", "融资"],
      },
      {
        title: "智能家居接入大模型，家电开始“主动服务”",
        content:
          "多家家电厂商在新品中接入大模型能力，空调、冰箱和洗衣机可以根据用户习惯主动提醒和调节。厂商表示，家庭场景对隐私和稳定性要求高，本地推理将是重要补充。",
        category: "AI 应用",
        source: "IT之家",
        publishedAt: "08:08",
        tags: ["智能家居", "大模型"],
      },
    ],
  },
];

function toBriefing(raw: RawBriefing): Briefing {
  const briefingId = `briefing-${raw.date}`;
  return {
    id: briefingId,
    date: raw.date,
    title: raw.title,
    summary: raw.summary,
    createdAt: `${raw.date}T05:05:00+08:00`,
    isMock: true,
    items: raw.items.map<NewsItem>((item, index) => ({
      id: `${briefingId}-item-${index + 1}`,
      briefingId,
      order: index + 1,
      title: item.title,
      content: item.content,
      category: item.category,
      source: item.source,
      publishedAt: item.publishedAt,
      tags: item.tags,
    })),
  };
}

/** 首次启动写入 SQLite 的种子数据（按日期倒序） */
export const MOCK_BRIEFINGS: Briefing[] = RAW_BRIEFINGS.map(toBriefing);

const TODAY_TITLES = [
  "今日 AI 科技早报：模型与算力齐头并进",
  "今日 AI 科技早报：智能体加速走进日常",
  "今日 AI 科技早报：端侧与开源持续升温",
  "今日 AI 科技早报：产业落地成为主旋律",
];

/**
 * 为指定日期生成一期 Mock 早报（用于演示“每天 05:00 抓取汇总”的流程）。
 * 从种子数据池中按日期轮换抽取 10 条，保证同一天生成的结果稳定。
 */
export function createMockBriefingForDate(date: string): Briefing {
  const pool = MOCK_BRIEFINGS.flatMap((b) => b.items);
  const seed = hashString(date);
  const briefingId = `briefing-${date}`;
  const items: NewsItem[] = [];
  for (let i = 0; i < 10; i++) {
    const src = pool[(seed + i * 7) % pool.length];
    items.push({
      ...src,
      id: `${briefingId}-item-${i + 1}`,
      briefingId,
      order: i + 1,
      tags: [...src.tags],
    });
  }
  const categories = Array.from(new Set(items.map((it) => it.category)));
  return {
    id: briefingId,
    date,
    title: TODAY_TITLES[seed % TODAY_TITLES.length],
    summary: `由 Mock 数据源按日期轮换生成的示例早报，覆盖${categories.join("、")}等方向，共 10 条。`,
    createdAt: new Date().toISOString(),
    isMock: true,
    items,
  };
}