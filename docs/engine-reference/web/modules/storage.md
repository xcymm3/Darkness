# 存储与生命周期

[IndexedDB 事务](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction)只在有效事务窗口发起请求。提前准备命令与写集，事务内读版本和写入资格，再串联存储请求。不要在其中等待图集、计时器或用户选择。以事务 complete 确认提交，abort 后重新打开只读核对。页面被系统回收时不保证最后一笔一定保存。

[Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API)与[容量估算](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/estimate)需要检查可用性，尤其是手机局域网 HTTP。写入正确性依赖 IndexedDB 内的所有者代次与版本校验，锁只优化抢占。容量估计不能替代处理失败。按[页面可见性](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)暂停和清空输入。
