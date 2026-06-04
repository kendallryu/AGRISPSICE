export type GarlicQuality = 'Class A' | 'Class B' | 'Class C';

export class MockTFLiteModel {
  private labels: GarlicQuality[] = ['Class A', 'Class B', 'Class C'];
  private index = 0;

  async load() {
    // Simulate async loading
    return new Promise<void>((resolve) => setTimeout(resolve, 100));
  }

  detectGarlic(_: any): boolean {
    // Mock garlic detection - always returns true for demo purposes
    return true;
  }

  predict(_: any): GarlicQuality {
    // Cycle through predictions for demo
    this.index = (this.index + 1) % this.labels.length;
    return this.labels[this.index];
  }
} 