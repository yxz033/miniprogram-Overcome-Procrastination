App({
  onLaunch: function () {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力')
    } else {
      wx.cloud.init({
        env: 'cloud1-2gehldvme5d203bb',
        traceUser: true,
      })
    }

    this.initUser()
  },

  initUser: function() {
    wx.cloud.callFunction({
      name: 'initUser',
      success: res => {
        console.log('用户初始化成功', res)
      },
      fail: err => {
        console.error('用户初始化失败', err)
      }
    })
  },

  globalData: {
    userInfo: null
  }
})
