const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    const tasksRes = await db.collection('tasks').where({
      status: 'completed'
    }).orderBy('createdAt', 'desc').limit(20).get()

    return {
      success: true,
      tasks: tasksRes.data
    }

  } catch (err) {
    console.error(err)
    return {
      success: false,
      error: err.message
    }
  }
}
