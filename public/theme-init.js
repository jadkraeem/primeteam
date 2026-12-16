// برايم تيم: الوضع الليلي أو النهاري قبل رسم الصفحة (اختيار المستخدم، وإلا نهاري من 6 صباحاً إلى 6 مساءً بتوقيت دمشق)
(function () {
  var t = null;
  try { t = localStorage.getItem('pt-theme'); } catch (e) { /* تجاهل */ }
  if (t !== 'light' && t !== 'dark') {
    var h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Damascus', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
    t = h >= 6 && h < 18 ? 'light' : 'dark';
  }
  document.documentElement.setAttribute('data-theme', t);
})();
