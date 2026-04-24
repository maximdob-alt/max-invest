const fetch = require('node-fetch');

async function testYahooAPI() {
  try {
    const res = await fetch('https://query1.finance.yahoo.com/v10/finance/quoteSummary/AAPL?modules=summaryDetail,defaultKeyStatistics,financialData');
    const data = await res.json();
    console.log(JSON.stringify(data, null, 2));
  } catch (err) {
    console.error(err);
  }
}

testYahooAPI();
