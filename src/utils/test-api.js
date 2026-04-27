const BASE_URL = 'https://corsproxy.io/?https://query1.finance.yahoo.com/v8/finance/chart';
const SUMMARY_URL = 'https://corsproxy.io/?https://query2.finance.yahoo.com/v10/finance/quoteSummary';

async function testApi() {
  const symbol = 'AAPL';
  console.log(`Testing Chart API for ${symbol}...`);
  try {
    const chartRes = await fetch(`${BASE_URL}/${symbol}?interval=1d&range=1d`);
    console.log(`Chart Response Status: ${chartRes.status}`);
    const chartData = await chartRes.json();
    console.log('Chart Data Result:', !!chartData.chart?.result?.[0]);
  } catch (err) {
    console.error('Chart API Error:', err.message);
  }

  console.log(`\nTesting Summary API for ${symbol}...`);
  try {
    const summaryRes = await fetch(`${SUMMARY_URL}/${symbol}?modules=summaryDetail&crumb=`);
    console.log(`Summary Response Status: ${summaryRes.status}`);
    const summaryData = await summaryRes.json();
    console.log('Summary Data Result:', !!summaryData.quoteSummary?.result?.[0]);
  } catch (err) {
    console.error('Summary API Error:', err.message);
  }
}

testApi();
