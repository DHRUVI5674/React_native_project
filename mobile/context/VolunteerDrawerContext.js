import React, { createContext, useContext, useState } from 'react';

const VolunteerDrawerContext = createContext({
  isDrawerOpen: false,
  openDrawer: () => {},
  closeDrawer: () => {},
  activeDrawerModal: null,
  openDrawerModal: () => {},
  closeDrawerModal: () => {},
});

export function VolunteerDrawerProvider({ children }) {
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
    <VolunteerDrawerContext.Provider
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
    </VolunteerDrawerContext.Provider>
  );
}

export function useVolunteerDrawer() {
  return useContext(VolunteerDrawerContext);
}
