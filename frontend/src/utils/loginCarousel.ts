export function getNextCarouselIndex(currentIndex: number, totalSlides: number): number {
  if (totalSlides <= 0) {
    return 0;
  }

  return (currentIndex + 1) % totalSlides;
}
