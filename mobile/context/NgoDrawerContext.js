import React, { createContext, useContext, useState } from 'react';

const NgoDrawerContext = createContext({
  isDrawerOpen: false,
  openDrawer: () => {},
  closeDrawer: () => {},
  activeDrawerModal: null,
  openDrawerModal: () => {},
  closeDrawerModal: () => {},
});

export function NgoDrawerProvider({ children }) {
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
    <NgoDrawerContext.Provider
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
    </NgoDrawerContext.Provider>
  );
}

export function useNgoDrawer() {
  return useContext(NgoDrawerContext);
}
