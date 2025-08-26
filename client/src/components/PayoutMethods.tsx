import { useState } from "react";
import { Button } from "@/components/ui/button";

// Define types for payout methods
type BasePayoutMethod = {
  id: number;
  name: string;
  connected: boolean;
  description: string;
  icon: React.ReactNode;
};

type ConnectedMethod = BasePayoutMethod & {
  connected: true;
  connectedAccount: string;
  bonus?: string;
};

type DisconnectedMethod = BasePayoutMethod & {
  connected: false;
  connectedAccount?: undefined;
  bonus?: string;
};

type PayoutMethod = ConnectedMethod | DisconnectedMethod;

interface PayoutMethodsProps {
  availableBalance: number;
  onCashout: () => void;
}

export default function PayoutMethods({ availableBalance, onCashout }: PayoutMethodsProps) {
  const [payoutMethods, setPayoutMethods] = useState<PayoutMethod[]>([
    {
      id: 1,
      name: 'PayPal',
      connected: true,
      connectedAccount: 'user@example.com',
      description: 'Receive payments directly to your PayPal account.',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
      )
    },
    {
      id: 2,
      name: 'Cryptocurrency',
      connected: false,
      description: 'Receive payments in Bitcoin, Ethereum, or other cryptocurrencies.',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-yellow-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )
    },
    {
      id: 3,
      name: 'Casino Deposit',
      connected: false,
      description: 'Receive payments directly to your casino balance with a 10% deposit bonus.',
      bonus: '+10% Bonus',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
        </svg>
      )
    }
  ]);

  const handleConnect = (id: number) => {
    setPayoutMethods(methods => methods.map(method => 
      method.id === id 
        ? { 
            ...method, 
            connected: true as const, 
            connectedAccount: 'user@example.com'
          }
        : method
    ));
  };

  return (
    <div className="dark-box glass-effect-dark rounded-xl overflow-hidden">
      <div className="p-6 border-b border-gray-800 flex justify-between items-center">
        <h2 className="text-lg font-medium text-white">Payout Methods</h2>
        {availableBalance > 0 && (
          <Button 
            onClick={onCashout}
            className="bg-brand-blue hover:bg-brand-dark-blue text-white"
          >
            Cash Out (${availableBalance.toFixed(2)})
          </Button>
        )}
      </div>
      <div className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {payoutMethods.map(method => (
            <div key={method.id} className="border border-gray-700 rounded-lg p-4 flex flex-col h-full bg-gray-900 bg-opacity-70">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center">
                  {method.icon}
                  <h3 className="font-medium ml-2 text-white">{method.name}</h3>
                </div>
                {method.connected ? (
                  <span className="badge badge-success">Connected</span>
                ) : method.bonus ? (
                  <span className="badge badge-primary">{method.bonus}</span>
                ) : (
                  <span className="badge badge-dark">Not Connected</span>
                )}
              </div>
              <p className="text-sm text-gray-300 mb-4">{method.description}</p>
              
              {method.connected ? (
                <div className="text-sm mt-auto">
                  <p className="text-gray-400">Connected account:</p>
                  <p className="font-medium text-gray-200">{method.connectedAccount}</p>
                </div>
              ) : (
                <Button 
                  className="mt-auto py-2 px-4 border border-brand-blue text-brand-blue rounded-lg hover:bg-brand-blue hover:text-white transition text-sm"
                  onClick={() => handleConnect(method.id)}
                >
                  Connect {method.name === 'Casino Affiliation' ? 'Account' : method.name === 'Cryptocurrency' ? 'Wallet' : ''}
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
