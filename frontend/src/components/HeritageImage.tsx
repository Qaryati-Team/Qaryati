import landscape from '../assets/terraced-hills.webp';

export function HeritageImage({ className = '' }: { className?: string }) {
  return (
    <figure className={`heritage-image ${className}`}>
      <img
        src={landscape}
        alt="Illustration of limestone homes and olive terraces across a hillside"
        fetchPriority="high"
      />
      <figcaption>Illustrative landscape</figcaption>
    </figure>
  );
}
