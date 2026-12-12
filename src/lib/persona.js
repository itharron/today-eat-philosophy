import { axisPosition } from './engine'

export const PERSONAS = {
  unconfirmed: {
    id: 'unconfirmed',
    name: '尚未确诊',
    en: 'UNCONFIRMED',
    tagline: '样本量不足，人格仍在成形。',
    desc: '你才来了一两次，诊所不便下结论。有些人第一次就暴露了自己，有些人需要多吃几顿才肯说实话。请继续进食，我们会继续观察。',
    advice: '建议再复诊两次。人格不是想出来的，是吃出来的。',
    color: 'brass',
    traits: ['待观察', '有潜力', '正在加载']
  },
  compensator: {
    id: 'compensator',
    name: '报复性补偿者',
    en: 'REVENGE EATER',
    tagline: '生活欠你的，你想用一顿火锅讨回来。',
    desc: '你有一个非常稳定的因果链：被辜负 → 想吃重的 → 吃完短暂升华 → 第二天继续被辜负。你不一定是爱吃辣，你只是需要一个足够响的方式，证明今天不是白白受的。诊所不建议你戒掉它，只建议你别在凌晨两点执行。',
    advice: '补偿可以，但别把补偿变成唯一的止痛药。锅底之外，也要有别的出口。',
    color: 'chili',
    traits: ['高辜负指数', '重口', '情绪驱动']
  },
  hedonist: {
    id: 'hedonist',
    name: '享乐主义者',
    en: 'HEDONIST',
    tagline: '你不是在吃饭，你是在给今天发奖金。',
    desc: '你的坐标长期落在火锅派一侧，且不太愿意为此道歉。你相信快乐是一种正当需求，不是需要被克制的缺点。你的问题是：奖金发得太频繁，年终奖就没了。但总体来说，你比大多数人都更诚实地对待自己的欲望。',
    advice: '享乐不是罪，前提是你能承担账单和第二天。偶尔留一顿清淡，是为了更长久的放纵。',
    color: 'chili',
    traits: ['稳定偏火锅', '肯为自己花钱', '不解释']
  },
  stoic: {
    id: 'stoic',
    name: '斯多葛主义者',
    en: 'STOIC',
    tagline: '你不能控制生活，但你能控制中午吃什么。',
    desc: '你面对失控的方式是缩小战场：既然大事管不了，那就先把这一餐管好。你未必真的喜欢沙拉，你只是需要一件确定能做成的事。这种自律很体面，也很孤独。诊所提醒你：控制感是药，不是饭。',
    advice: '能控制的部分尽量控制，不能控制的部分，允许它发生。偶尔吃顿热的，天不会塌。',
    color: 'leaf',
    traits: ['稳定偏沙拉', '低客单', '需要秩序']
  },
  ascetic: {
    id: 'ascetic',
    name: '苦行式自律者',
    en: 'ASCETIC',
    tagline: '你把「少吃」当成了一种立场。',
    desc: '你的坐标接近沙拉派最远端，且被辜负指数并不高——这说明你不是在补偿，你是在修行。你享受那种「我忍住了」的隐秘快感。风险在于：意志力有额度，透支之后往往连本带利地反弹。',
    advice: '自律值得尊重，但请确认这是你选的，而不是你在惩罚自己。每周留一餐，允许自己不像一份简历。',
    color: 'leaf',
    traits: ['极端偏沙拉', '低热量', '意志力表演']
  },
  pseudoNihilist: {
    id: 'pseudoNihilist',
    name: '伪虚无主义者',
    en: 'PSEUDO-NIHILIST',
    tagline: '嘴上说着「随便」，心里其实全都记得。',
    desc: '你的坐标长期贴着中线，折中率极高。你擅长说「都行」「无所谓」「你定」，然后在心里默默给每个选项打分。你不是没有偏好，你只是不想为偏好负责。折中方案是你的舒适区：既保留了火锅的形式，又免去了油碟的代价。',
    advice: '偶尔明确一次。说出「我要吃这个」不会失去谁，反而会让别人轻松一点。',
    color: 'brass',
    traits: ['高折中率', '坐标居中', '口是心非']
  },
  pacifist: {
    id: 'pacifist',
    name: '温和的和平主义者',
    en: 'PACIFIST',
    tagline: '你和生活没有和解，但也没有开战。',
    desc: '你的坐标稳定在中线附近，被辜负指数中等，选择常常是「有汤、有肉、不太辣」。你不追求极致的安慰，也不追求极致的胜利，你只想平稳地过了这一顿。这不是没性格，这是一种成熟的节能模式。',
    advice: '平稳很好，但别让「还行」变成默认设置。偶尔选一次极端，你会更了解自己。',
    color: 'brass',
    traits: ['坐标居中', '情绪稳定', '低冲突']
  },
  swing: {
    id: 'swing',
    name: '摇摆的折中派',
    en: 'SWING EATER',
    tagline: '你的饮食记录读起来像一份心电图。',
    desc: '你的坐标在火锅派和沙拉派之间来回横跳，且幅度不小。周一藜麦，周三烧烤，周五忏悔，周日重启。你不缺决心，你缺的是连续性。但换个角度看：你至少没有把自己固定成一种人。',
    advice: '别在两种模式之间反复清算自己。选一个方向待两周，再评价效果。',
    color: 'brass',
    traits: ['波动大', '周期性强', '反复重启']
  }
}

export function computePersona(history) {
  const count = history.length

  const empty = count === 0
  const avgX = empty ? null : history.reduce((s, h) => s + h.x, 0) / count
  const avgIndex = empty ? null : Math.round(history.reduce((s, h) => s + h.index, 0) / count)
  const avgPrice = empty ? null : Math.round(history.reduce((s, h) => s + h.price, 0) / count)
  const hotShare = empty ? 0 : Math.round((history.filter((h) => h.x < 0).length / count) * 100)
  const compromiseRate = empty ? 0 : history.filter((h) => h.band === 'middle').length / count
  const sd = empty ? null : Math.sqrt(history.reduce((s, h) => s + (h.x - avgX) ** 2, 0) / count)

  let persona = PERSONAS.unconfirmed
  if (count >= 3) {
    if (avgX <= -0.45 && avgIndex >= 62) persona = PERSONAS.compensator
    else if (avgX <= -0.35) persona = PERSONAS.hedonist
    else if (avgX >= 0.55 && avgIndex <= 40) persona = PERSONAS.ascetic
    else if (avgX >= 0.35) persona = PERSONAS.stoic
    else if (sd >= 0.33) persona = PERSONAS.swing
    else if (compromiseRate >= 0.45) persona = PERSONAS.pseudoNihilist
    else if (Math.abs(avgX) <= 0.18) persona = PERSONAS.pacifist
    else persona = PERSONAS.swing
  }

  return {
    persona,
    stats: {
      count,
      avgX,
      avgIndex,
      avgPrice,
      hotShare,
      sd,
      compromiseRate: Math.round(compromiseRate * 100),
      position: empty ? null : axisPosition(avgX)
    }
  }
}
