import PulseDashboard from "../components/PulseDashboard";

export default function Home() {
  return (
    <main className="wrap">
      <header className="hero">
        <div className="logo">TAO <span>Pulse</span></div>
        <p className="tag">Your daily BTC, ETH and SOL read, written by decentralized AI on Bittensor.</p>
      </header>
      <PulseDashboard />
      <footer className="foot">
        Built with Bittensor subnets: SN64 Chutes (LLM), SN50 Synth (forecasts), SN22 Desearch (X search). Market data: Binance, CoinGecko, alternative.me. Not financial advice.
      </footer>
    </main>
  );
}
