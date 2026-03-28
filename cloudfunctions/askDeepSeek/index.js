const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command
const axios = require('axios')

const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/chat/completions'

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { task } = event

  const apiKey = process.env.DEEPSEEK_API_KEY

  let result

  try {
    if (apiKey) {
      result = await callDeepSeekAPI(task, apiKey)
    } else {
      console.log('未配置DEEPSEEK_API_KEY，使用fallback结果')
      result = getFallbackResult(task)
    }
  } catch (err) {
    console.error('DeepSeek API调用失败，使用fallback结果:', err)
    result = getFallbackResult(task)
  }

  try {
    const taskRes = await db.collection('tasks').add({
      data: {
        title: task,
        status: 'in_progress',
        encouragement: result.encouragement,
        score: 0,
        createdAt: new Date(),
        completedAt: null
      }
    })

    const taskId = taskRes._id

    for (const mt of result.microtasks) {
      await db.collection('microtasks').add({
        data: {
          taskId: taskId,
          content: mt.content,
          tip: mt.tip,
          emoji: mt.emoji,
          order: mt.order,
          completed: false,
          completedAt: null,
          score: 2,
          createdAt: new Date()
        }
      })
    }

    const microtasksWithId = result.microtasks.map((mt, i) => ({
      ...mt,
      _id: `temp_${i}`
    }))

    return {
      success: true,
      encouragement: result.encouragement,
      microtasks: microtasksWithId,
      tips: result.tips,
      taskId: taskId
    }

  } catch (err) {
    console.error('数据库操作失败:', err)
    return {
      success: false,
      error: err.message
    }
  }
}

async function callDeepSeekAPI(task, apiKey) {
  const prompt = `你是一个专门帮助人们克服拖延症的教练。请将以下大任务拆解成5个极其简单、2分钟内就能完成的微步骤。

要求：
1. 每个步骤必须非常具体、可执行
2. 每个步骤都要有一个简短的"行动锦囊"（心理建设小贴士）
3. 为每个步骤配一个合适的Emoji图标
4. 提供一句专属的鼓励语
5. 返回纯JSON格式，不要任何其他文字说明

返回格式示例：
{
  "encouragement": "太棒了！你已经迈出了第一步！",
  "microtasks": [
    {
      "content": "具体步骤内容1",
      "tip": "行动锦囊1",
      "emoji": "📝",
      "order": 1
    },
    {
      "content": "具体步骤内容2",
      "tip": "行动锦囊2",
      "emoji": "🧹",
      "order": 2
    }
  ],
  "tips": [
    "心理建设贴士1",
    "心理建设贴士2",
    "心理建设贴士3"
  ]
}

任务：${task}`

  const requestData = {
    model: 'deepseek-chat',
    messages: [
      {
        role: 'user',
        content: prompt
      }
    ],
    temperature: 0.7,
    max_tokens: 1000,
    response_format: { type: 'json_object' }
  }

  try {
    const response = await axios.post(
      DEEPSEEK_API_URL,
      requestData,
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        timeout: 30000
      }
    )

    const content = response.data.choices[0].message.content
    const result = JSON.parse(content)
    
    if (!result.microtasks || !Array.isArray(result.microtasks)) {
      throw new Error('API返回格式不正确')
    }

    return result
  } catch (err) {
    console.error('DeepSeek API请求失败:', err.response?.data || err.message)
    throw err
  }
}

function getFallbackResult(task) {
  return {
    encouragement: "开始了就成功了一半！加油！",
    microtasks: [
      { content: "花1分钟思考这个任务的第一步是什么", tip: "只要开始，就比什么都不做好", emoji: "🤔", order: 1 },
      { content: "把这个任务写在便签上", tip: "写下来能让任务更具体", emoji: "📝", order: 2 },
      { content: "设置一个5分钟的倒计时，开始行动", tip: "5分钟很短，很容易完成", emoji: "⏱️", order: 3 },
      { content: "完成第一个小部分后，休息1分钟", tip: "小奖励能带来持续动力", emoji: "☕", order: 4 },
      { content: "回顾一下刚才的成果，给自己点赞", tip: "认可自己的努力很重要", emoji: "👍", order: 5 }
    ],
    tips: [
      "完美主义是拖延的大敌，先完成再完美",
      "把任务拆小到可笑的程度，就不会害怕开始了",
      "专注于当下的5分钟，而不是整个大任务"
    ]
  }
}
