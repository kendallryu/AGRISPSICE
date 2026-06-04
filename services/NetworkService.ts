export interface NetworkStatus {
  isConnected: boolean;
  type: string | null;
  isInternetReachable: boolean;
}

export class NetworkService {
  static async checkConnection(): Promise<NetworkStatus> {
    try {
      // Simple network check using fetch
      const response = await fetch('https://www.google.com', {
        method: 'HEAD',
        mode: 'no-cors',
        cache: 'no-cache'
      });
      
      return {
        isConnected: true,
        type: 'wifi', // Assume WiFi for now
        isInternetReachable: true,
      };
    } catch (error) {
      console.log('Network check failed:', error);
      return {
        isConnected: false,
        type: null,
        isInternetReachable: false,
      };
    }
  }

  static subscribeToNetworkChanges(callback: (status: NetworkStatus) => void) {
    // Simple polling approach
    const interval = setInterval(async () => {
      const status = await NetworkService.checkConnection();
      callback(status);
    }, 5000);

    return () => clearInterval(interval);
  }
}
