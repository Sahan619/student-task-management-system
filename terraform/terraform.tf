terraform {
  backend "azurerm" {
    resource_group_name  = "student-management-rg"
    storage_account_name = "ststudenttfstate2026"
    container_name       = "tfstate"
    key                  = "student-management.terraform.tfstate"
    use_azuread_auth     = true
  }

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "4.80.0"

    }
  }
}
