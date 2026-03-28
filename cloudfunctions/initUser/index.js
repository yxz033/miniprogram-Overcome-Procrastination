const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    const userRes = await db.collection('users').where({
      _openid: openid
    }).get()

    if (userRes.data.length === 0) {
      await db.collection('users').add({
        data: {
          nickname: '拖延症战士',
          avatarUrl: '',
          totalScore: 0,
          level: 1,
          completedTasks: 0,
          createdAt: new Date()
        }
      })
      return {
        success: true,
        message: '用户创建成功',
        isNew: true
      }
    } else {
      return {
        success: true,
        message: '用户已存在',
        user: userRes.data[0],
        isNew: false
      }
    }
  } catch (err) {
    console.error(err)
    return {
      success: false,
      error: err.message
    }
  }
}
