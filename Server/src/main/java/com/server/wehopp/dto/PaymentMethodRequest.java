package com.server.wehopp.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.Data;

@Data
public class PaymentMethodRequest {
    private Long userId;
    private String type;
    private String brand;
    private String bank;
    
    @JsonProperty("account")
    private String accountNumber;
    
    private String expiry;
    private String name;

}