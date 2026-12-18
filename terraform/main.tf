resource "azurerm_linux_virtual_machine" "res-0" {
  admin_username        = "azureuser"
  location              = "koreacentral"
  name                  = "STUDENT-MANAGEMENT-VM"
  network_interface_ids = [azurerm_network_interface.res-3.id]
  resource_group_name   = "STUDENT-MANAGEMENT-RG"
  secure_boot_enabled   = true
  size                  = "Standard_B2ls_v2"
  vtpm_enabled          = true
  additional_capabilities {
  }
  admin_ssh_key {
    public_key = "ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABgQCZbpFmGtmymXGmxixjrW6IlY/patFB3+oVAtY0eh+szYISU6j1ZuYpx4Gzj8SR3jJPc+ZOvoeKB42wa3dx+ZCKMy0C6xzFlrB6iZ21uZcTy75UdJiFn9EX46L5bb19uDEuAU3yg3KKdwJEOMLoLWwsoLkfHlWYKdZhgWcMLHapCASgURQAVq+wAAg1vltlOR5evlURcOcMJ3LzkdFdsZ/Ni5VXICkWMZIBxr2ZWkHZc0D41/hehr5SQAfAWKwmNi4w1KORqFvbFC8+NydppQd6wBhuptE7r21BwVyL7c1BbA0lnF/hUtcpcztyOhRIu6Z48dgcLvyKgRqIcmpedyLprqOjHN4XOMT/15LCMLR0lwosMaNrwoBxsVCfJFFAnO00DELFqDFoU/yLn+5ALHmHv/0qJAGVnjR6Sy/AUEprUOxBEms7vPLE7ZUcyr1LVuvEnXGyF2h5t6fcI7+3NCIJchmQonrGVCPTB8cpW7BcoApCsIWwGjI4RGJqyOTEjL0= generated-by-azure"
    username   = "azureuser"
  }
  boot_diagnostics {
  }
  os_disk {
    caching              = "ReadWrite"
    storage_account_type = "Premium_LRS"
  }
  source_image_reference {
    offer     = "ubuntu-24_04-lts"
    publisher = "canonical"
    sku       = "server"
    version   = "latest"
  }
}
resource "azurerm_resource_group" "res-1" {
  location = "eastus"
  name     = "student-management-rg"
}
resource "azurerm_ssh_public_key" "res-2" {
  location            = "koreacentral"
  name                = "student-management-key"
  public_key          = "ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABgQCZbpFmGtmymXGmxixjrW6IlY/patFB3+oVAtY0eh+szYISU6j1ZuYpx4Gzj8SR3jJPc+ZOvoeKB42wa3dx+ZCKMy0C6xzFlrB6iZ21uZcTy75UdJiFn9EX46L5bb19uDEuAU3yg3KKdwJEOMLoLWwsoLkfHlWYKdZhgWcMLHapCASgURQAVq+wAAg1vltlOR5evlURcOcMJ3LzkdFdsZ/Ni5VXICkWMZIBxr2ZWkHZc0D41/hehr5SQAfAWKwmNi4w1KORqFvbFC8+NydppQd6wBhuptE7r21BwVyL7c1BbA0lnF/hUtcpcztyOhRIu6Z48dgcLvyKgRqIcmpedyLprqOjHN4XOMT/15LCMLR0lwosMaNrwoBxsVCfJFFAnO00DELFqDFoU/yLn+5ALHmHv/0qJAGVnjR6Sy/AUEprUOxBEms7vPLE7ZUcyr1LVuvEnXGyF2h5t6fcI7+3NCIJchmQonrGVCPTB8cpW7BcoApCsIWwGjI4RGJqyOTEjL0= generated-by-azure"
  resource_group_name = azurerm_resource_group.res-1.name
}
resource "azurerm_network_interface" "res-3" {
  accelerated_networking_enabled = true
  location                       = "koreacentral"
  name                           = "student-management-vm11"
  resource_group_name            = azurerm_resource_group.res-1.name
  ip_configuration {
    name                          = "ipconfig1"
    private_ip_address_allocation = "Dynamic"
    public_ip_address_id          = azurerm_public_ip.res-8.id
    subnet_id                     = azurerm_subnet.res-10.id
  }
}
resource "azurerm_network_interface_security_group_association" "res-4" {
  network_interface_id      = azurerm_network_interface.res-3.id
  network_security_group_id = azurerm_network_security_group.res-5.id
}
resource "azurerm_network_security_group" "res-5" {
  location            = "koreacentral"
  name                = "student-management-vm-nsg"
  resource_group_name = azurerm_resource_group.res-1.name
}
resource "azurerm_network_security_rule" "res-6" {
  access                      = "Allow"
  destination_address_prefix  = "*"
  destination_port_range      = "5174"
  direction                   = "Inbound"
  name                        = "Allow-Frontend-5174"
  network_security_group_name = "student-management-vm-nsg"
  priority                    = 310
  protocol                    = "Tcp"
  resource_group_name         = azurerm_resource_group.res-1.name
  source_address_prefix       = "*"
  source_port_range           = "*"
  depends_on = [
    azurerm_network_security_group.res-5,
  ]
}
resource "azurerm_network_security_rule" "res-7" {
  access                      = "Allow"
  destination_address_prefix  = "*"
  destination_port_range      = "22"
  direction                   = "Inbound"
  name                        = "SSH"
  network_security_group_name = "student-management-vm-nsg"
  priority                    = 300
  protocol                    = "Tcp"
  resource_group_name         = azurerm_resource_group.res-1.name
  source_address_prefix       = "*"
  source_port_range           = "*"
  depends_on = [
    azurerm_network_security_group.res-5,
  ]
}
resource "azurerm_public_ip" "res-8" {
  allocation_method   = "Static"
  location            = "koreacentral"
  name                = "student-management-vm-ip"
  resource_group_name = azurerm_resource_group.res-1.name
}
resource "azurerm_virtual_network" "res-9" {
  address_space       = ["172.16.0.0/16"]
  location            = "koreacentral"
  name                = "vnet-koreacentral-1"
  resource_group_name = azurerm_resource_group.res-1.name
}
resource "azurerm_subnet" "res-10" {
  address_prefixes     = ["172.16.0.0/24"]
  name                 = "snet-koreacentral-1"
  resource_group_name  = azurerm_resource_group.res-1.name
  virtual_network_name = "vnet-koreacentral-1"
  depends_on = [
    azurerm_virtual_network.res-9,
  ]
}
