const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { microtaskId, taskId, index } = event

  try {
    const taskRes = await db.collection('tasks').doc(taskId).get()
    const task = taskRes.data

    if (!task) {
      return {
        success: false,
        error: '任务不存在'
      }
    }

    const microtasksRes = await db.collection('microtasks').where({
      taskId: taskId
    }).orderBy('order', 'asc').get()

    const microtasks = microtasksRes.data
    
    if (index >= 0 && index < microtasks.length) {
      const mt = microtasks[index]
      await db.collection('microtasks').doc(mt._id).update({
        data: {
          completed: true,
          completedAt: new Date()
        }
      })
    }

    const completedCount = microtasks.filter(mt => mt.completed).length + 1
    const allCompleted = completedCount >= microtasks.length

    const score = 2
    const newTaskScore = task.score + score

    await db.collection('tasks').doc(taskId).update({
      data: {
        score: newTaskScore,
        status: allCompleted ? 'completed' : 'in_progress',
        completedAt: allCompleted ? new Date() : task.completedAt
      }
    })

    const userRes = await db.collection('users').where({
      _openid: openid
    }).get()

    let user
    let newTotalScore = 0
    let newLevel = 1
    let newCompletedTasks = 0

    if (userRes.data.length > 0) {
      user = userRes.data[0]
      newTotalScore = user.totalScore + score
      newLevel = calculateLevel(newTotalScore)
      newCompletedTasks = user.completedTasks + (allCompleted ? 1 : 0)

      await db.collection('users').doc(user._id).update({
        data: {
          totalScore: newTotalScore,
          level: newLevel,
          completedTasks: newCompletedTasks
        }
      })
    }

    return {
      success: true,
      score: score,
      allCompleted: allCompleted,
      totalScore: newTotalScore,
      level: newLevel
    }

  } catch (err) {
    console.error(err)
    return {
      success: false,
      error: err.message
    }
  }
}

function calculateLevel(score) {
  if (score < 50) return 1
  if (score < 100) return 2
  return 3
}
