const PROXY_URL = 'https://api.allorigins.win/raw?url=';
const CHART_URL = 'https://query1.finance.yahoo.com/v8/finance/chart';
const SUMMARY_URL = 'https://query2.finance.yahoo.com/v10/finance/quoteSummary';

async function testApi() {
  const symbol = 'AAPL';
  console.log(`Testing AllOrigins Proxy for ${symbol}...`);
  
  const target = `${CHART_URL}/${symbol}?interval=1d&range=1d`;
  const url = `${PROXY_URL}${encodeURIComponent(target)}`;
  
  try {
    const res = await fetch(url);
    console.log(`Response Status: ${res.status}`);
    const data = await res.json();
    console.log('Chart Data Result:', !!data.chart?.result?.[0]);
  } catch (err) {
    console.error('API Error:', err.message);
  }
}

testApi();
