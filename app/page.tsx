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
        Built with Bittensor subnets: SN132 Kitani (free LLM), SN45 AlphaRidge (verified news events, free). Optional paid add-ons: SN64 Chutes, SN50 Synth, SN22 Desearch. Market data: Binance, CoinGecko, alternative.me. Not financial advice.
      </footer>
    </main>
  );
}
