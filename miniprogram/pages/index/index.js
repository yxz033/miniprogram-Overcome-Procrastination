const app = getApp()

Page({
  data: {
    currentState: 'input',
    taskInput: '',
    taskTitle: '',
    isLoading: false,
    coachText: '今天想搞定什么？',
    microtasks: [],
    tips: [],
    currentScore: 0,
    currentLevel: 1,
    taskScore: 0,
    taskId: null,
    showConfetti: false,
    levelUp: false,
    newLevel: 1,
    showHistoryModal: false,
    historyList: [],
    scoreBubbles: [],
    bubbleId: 0
  },

  onLoad: function() {
    this.loadUserInfo()
  },

  loadUserInfo: function() {
    wx.cloud.database().collection('users').limit(1).get({
      success: res => {
        if (res.data.length > 0) {
          const user = res.data[0]
          this.setData({
            currentScore: user.totalScore || 0,
            currentLevel: user.level || 1
          })
        }
      }
    })
  },

  onTaskInput: function(e) {
    this.setData({
      taskInput: e.detail.value
    })
  },

  createPlan: function() {
    if (!this.data.taskInput.trim()) {
      return
    }

    this.setData({
      isLoading: true,
      coachText: '收到！我正在帮你把大块头任务拆成小积木...'
    })

    this.startTypewriterEffect('收到！我正在帮你把大块头任务拆成小积木...')

    wx.cloud.callFunction({
      name: 'askDeepSeek',
      data: {
        task: this.data.taskInput
      },
      success: res => {
        console.log('任务拆解成功', res)
        if (res.result && res.result.success) {
          const result = res.result
          this.setData({
            currentState: 'execute',
            taskTitle: this.data.taskInput,
            microtasks: result.microtasks.map((t, i) => ({
              ...t,
              _id: `temp_${i}`
            })),
            tips: result.tips,
            coachText: result.encouragement,
            taskId: result.taskId,
            isLoading: false
          })
        }
      },
      fail: err => {
        console.error('任务拆解失败', err)
        this.setData({
          isLoading: false,
          coachText: '抱歉，出了点小问题，再试一次吧！'
        })
        wx.showToast({
          title: '创建失败，请重试',
          icon: 'none'
        })
      }
    })
  },

  startTypewriterEffect: function(text) {
    let index = 0
    this.setData({ coachText: '' })
    const interval = setInterval(() => {
      if (index < text.length) {
        this.setData({
          coachText: text.slice(0, index + 1)
        })
        index++
      } else {
        clearInterval(interval)
      }
    }, 50)
  },

  toggleMicrotask: function(e) {
    const { id, index } = e.currentTarget.dataset
    const microtasks = this.data.microtasks
    
    if (microtasks[index].completed) {
      return
    }

    this.showScoreBubble(e)

    microtasks[index].completed = true

    this.setData({
      microtasks: [...microtasks]
    })

    wx.cloud.callFunction({
      name: 'completeMicrotask',
      data: {
        microtaskId: id,
        taskId: this.data.taskId,
        index: index
      },
      success: res => {
        if (res.result && res.result.success) {
          const result = res.result
          const newScore = this.data.currentScore + result.score
          
          let levelUp = false
          let newLevel = this.data.currentLevel
          const oldLevel = this.calculateLevel(this.data.currentScore)
          newLevel = this.calculateLevel(newScore)
          if (newLevel > oldLevel) {
            levelUp = true
          }

          this.setData({
            currentScore: newScore,
            currentLevel: newLevel,
            taskScore: this.data.taskScore + result.score
          })

          if (result.allCompleted) {
            this.setData({
              currentState: 'complete',
              showConfetti: true,
              levelUp: levelUp,
              newLevel: newLevel,
              coachText: '太棒了！你完成了全部任务！🎉'
            })
            this.startConfetti()
          }
        }
      }
    })
  },

  showScoreBubble: function(e) {
    const query = wx.createSelectorQuery()
    query.selectViewport().scrollOffset()
    query.exec((res) => {
      const scrollTop = res[0].scrollTop || 0
      
      const bubbleId = this.data.bubbleId + 1
      const newBubble = {
        id: bubbleId,
        score: 2,
        top: (e.detail.y || 300) + scrollTop - 50,
        left: (e.detail.x || 200) - 30
      }

      this.setData({
        scoreBubbles: [...this.data.scoreBubbles, newBubble],
        bubbleId: bubbleId
      })

      setTimeout(() => {
        this.setData({
          scoreBubbles: this.data.scoreBubbles.filter(b => b.id !== bubbleId)
        })
      }, 1000)
    })
  },

  calculateLevel: function(score) {
    if (score < 50) return 1
    if (score < 100) return 2
    return 3
  },

  startConfetti: function() {
    setTimeout(() => {
      this.setData({ showConfetti: false })
    }, 3000)
  },

  resetToInput: function() {
    this.setData({
      currentState: 'input',
      taskInput: '',
      taskTitle: '',
      microtasks: [],
      tips: [],
      coachText: '今天想搞定什么？',
      taskScore: 0,
      taskId: null,
      showConfetti: false,
      levelUp: false
    })
  },

  showHistory: function() {
    this.setData({ showHistoryModal: true })
    this.loadHistory()
  },

  hideHistory: function() {
    this.setData({ showHistoryModal: false })
  },

  stopPropagation: function() {
  },

  loadHistory: function() {
    wx.cloud.callFunction({
      name: 'getHistory',
      success: res => {
        if (res.result && res.result.success) {
          const historyList = res.result.tasks.map(t => ({
            ...t,
            timeText: this.formatTime(t.createdAt)
          }))
          this.setData({ historyList })
        }
      },
      fail: err => {
        console.error('获取历史失败', err)
      }
    })
  },

  formatTime: function(dateStr) {
    const date = new Date(dateStr)
    const now = new Date()
    const diff = now - date
    
    if (diff < 60000) return '刚刚'
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`
    
    return `${date.getMonth() + 1}/${date.getDate()}`
  }
})
