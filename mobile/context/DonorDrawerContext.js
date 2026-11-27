import React, { createContext, useContext, useState } from 'react';

const DonorDrawerContext = createContext({
  isDrawerOpen: false,
  openDrawer: () => {},
  closeDrawer: () => {},
  activeDrawerModal: null,
  openDrawerModal: () => {},
  closeDrawerModal: () => {},
});

export function DonorDrawerProvider({ children }) {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeDrawerModal, setActiveDrawerModal] = useState(null);

  const openDrawer = () => setIsDrawerOpen(true);
  const closeDrawer = () => setIsDrawerOpen(false);

  const openDrawerModal = (modalName) => {
    setIsDrawerOpen(false);
    setActiveDrawerModal(modalName);
  };

  const closeDrawerModal = () => setActiveDrawerModal(null);

  return (
    <DonorDrawerContext.Provider
      value={{
        isDrawerOpen,
        openDrawer,
        closeDrawer,
        activeDrawerModal,
        openDrawerModal,
        closeDrawerModal,
      }}
    >
      {children}
    </DonorDrawerContext.Provider>
  );
}

export function useDonorDrawer() {
  return useContext(DonorDrawerContext);
}
